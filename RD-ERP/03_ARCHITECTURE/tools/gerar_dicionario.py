#!/usr/bin/env python3
"""Gera a parte tabular de DATA_DICTIONARY.md a partir de schema-preliminar.sql.

Uso: python gerar_dicionario.py [schema.sql] > tabelas.md
Só lê o SQL; não liga a nenhuma base. Descrições vêm apenas dos comentários
`--` do SQL (coluna: comentário na mesma linha; tabela: linhas imediatamente acima).
Classificação de dado pessoal: heurística por nome de coluna [Proposta],
ver DATA_DICTIONARY.md secção 4.
"""
import re
import sys
from pathlib import Path

CONSTRAINT_START = re.compile(r'^(foreign\s+key|check|unique|constraint|exclude|primary\s+key)\b', re.I)
TYPE_STOP = re.compile(r'\s+(not\s+null|null|default|primary\s+key|references|check|unique|generated|constraint)\b', re.I)

PESSOAL_EXATO = {
    'nome', 'nome_completo', 'email', 'email_geral', 'telefone', 'telefone_geral', 'nif', 'niss',
    'id_fiscal_estrangeiro', 'iban', 'morada', 'morada_fiscal', 'municipio_fiscal', 'sigla',
    'data_nascimento', 'documento_identificacao', 'cargo', 'ip', 'user_agent', 'origem_importacao',
}
# Texto livre pode conter dados pessoais: tratado como pessoal por precaução.
PESSOAL_SUBSTR = ('observac', 'nota', 'motivo', 'comentario', 'justificacao', 'descricao', 'mensagem', 'texto')
# Descrições que o ERD fornece (DATABASE_ERD.md secção 2 e 5.2); aplicadas só quando o SQL não traz comentário.
ERD_DESC = {
    'id': 'Identificador uuid gerado (ERD §2.2); nos históricos append-only é bigint identity.',
    'organizacao_id': 'Organização (gabinete) a que o registo pertence (ERD §2.6 e §3).',
    'criado_em': 'Instante de criação, timestamptz (ERD §2.3 e §2.6).',
    'criado_por': 'Perfil que criou o registo (ERD §2.6).',
    'atualizado_em': 'Instante da última atualização, mantido por trigger (ERD §2.6, §5.3).',
    'atualizado_por': 'Perfil que fez a última atualização, mantido por trigger (ERD §2.6, §5.3).',
    'versao': 'Número de versão para bloqueio otimista; trigger faz versao + 1 (ERD §2.6, §5.3).',
    'eliminado_em': 'Eliminação lógica: instante em que foi arquivado (ERD §2.6).',
    'eliminado_por': 'Eliminação lógica: perfil que arquivou (ERD §2.6).',
    'lote_importacao_id': 'Lote de importação de origem (ERD §2.6, MIGRATION_STRATEGY.md).',
    'origem_importacao': 'Origem do registo importado (ERD §2.6, MIGRATION_STRATEGY.md).',
    'prazo_legal_efetivo': 'Coluna gerada: coalesce(prazo_prorrogado, prazo_oficial, prazo_calculado) (ERD §5.2).',
    'origem_prazo': 'Coluna gerada: indica qual dos três prazos foi usado no prazo legal efetivo (ERD §5.2).',
    'regra_versao_id': 'Versão da regra que gerou a instância; fora da chave natural (ERD §1).',
}
JSON_PESSOAL = {'antes', 'depois', 'detalhe', 'atributos_extra', 'metadados', 'payload'}


# Nome e NIF só são pessoais em `clientes` (pode ser pessoa singular); noutras tabelas
# o nome é de entidade, catálogo ou configuração.
SO_EM_CLIENTES = {'nome', 'nif', 'id_fiscal_estrangeiro'}


def pessoal(tabela, col, tipo):
    c, t = col.lower(), tipo.lower()
    if c in SO_EM_CLIENTES:
        return 'Sim' if tabela == 'clientes' else 'Não'
    if c in PESSOAL_EXATO:
        return 'Sim'
    if t.startswith('text') and any(s in c for s in PESSOAL_SUBSTR) and not c.startswith('requer_') and not c.endswith(('_tipo', '_categoria')):
        return 'Sim'
    if t.startswith('jsonb') and c in JSON_PESSOAL:
        return 'Sim'
    return 'Não'


def strip_comment(line):
    q = False
    for i, ch in enumerate(line):
        if ch == "'":
            q = not q
        if not q and line[i:i + 2] == '--':
            return line[:i], line[i + 2:].strip()
    return line, ''


def split_items(body_lines):
    """Divide o corpo da tabela em itens de topo; devolve [(texto, comentario)]."""
    items = []          # cada item: [texto, [comentarios]]
    cur, cur_com = '', []
    depth, q = 0, False
    for line in body_lines:
        code, com = strip_comment(line)
        has_code_open = False
        for ch in code:
            if ch == "'":
                q = not q
            if not q:
                if ch == '(':
                    depth += 1
                elif ch == ')':
                    depth -= 1
                elif ch == ',' and depth == 0:
                    items.append([cur.strip(), cur_com])
                    cur, cur_com = '', []
                    has_code_open = False
                    continue
            cur += ch
            if not ch.isspace():
                has_code_open = True
        if com:
            if has_code_open or cur.strip():
                cur_com.append(com)
            elif items:
                items[-1][1].append(com)   # comentário depois da vírgula
        cur += '\n'
    if cur.strip():
        items.append([cur.strip(), cur_com])
    return [(t, ' '.join(c)) for t, c in items if t]


def parse_col(item):
    m = re.match(r'^("?[a-z_][a-z0-9_]*"?)\s+(.*)$', item, re.I | re.S)
    if not m:
        return None
    name, rest = m.group(1), re.sub(r'\s+', ' ', m.group(2)).strip()
    tipo = TYPE_STOP.split(rest, 1)[0].strip()
    pk = bool(re.search(r'primary key', rest, re.I))
    notnull = pk or bool(re.search(r'\bnot null\b', rest, re.I))
    restr = []
    if pk:
        restr.append('PK')
    ref = re.search(r'references\s+([\w.]+)\s*\(([^)]*)\)', rest, re.I)
    if ref:
        restr.append(f'FK {ref.group(1).replace("public.", "")}({ref.group(2).strip()})')
    if re.search(r'\bunique\b', rest, re.I):
        restr.append('UNIQUE')
    chk = re.search(r'check\s*\((.*)\)', rest, re.I)
    if chk:
        txt = re.sub(r'\s+', ' ', chk.group(1)).strip()
        restr.append('CHECK ' + (txt if len(txt) <= 90 else txt[:87] + '...'))
    d = re.search(r'default\s+(.+?)(?:\s+(?:not null|null|check|references|unique|primary key|constraint)\b|$)', rest, re.I)
    if d:
        restr.append('DEFAULT ' + d.group(1).strip())
    if re.search(r'generated always as', rest, re.I):
        restr.append('Coluna gerada')
    return name.strip('"'), tipo, ('Não' if notnull else 'Sim'), restr


def table_comment(lines, idx):
    out, j = [], idx - 1
    while j >= 0 and lines[j].startswith('--'):
        t = lines[j][2:].strip()
        if t and not set(t) <= {'-'}:
            out.append(t)
        j -= 1
    txt = ' '.join(reversed(out))
    if len(out) == 1 and re.match(r'^\d+\.\s[^:.]*$', txt):   # título de secção do SQL, não descrição
        return ''
    return txt


def main(path):
    lines = Path(path).read_text(encoding='utf8').splitlines()
    tabelas, ordem = {}, []
    i = 0
    while i < len(lines):
        m = re.match(r'^create table (?:if not exists )?public\.(\w+)\s*\(', lines[i], re.I)
        if m:
            nome, j, body = m.group(1), i + 1, []
            while not lines[j].startswith(');'):
                body.append(lines[j])
                j += 1
            tabelas[nome] = {'desc': table_comment(lines, i), 'itens': split_items(body)}
            ordem.append(nome)
            i = j
        i += 1
    for ln in lines:  # colunas acrescentadas a tabelas do CRM
        m = re.match(r'^alter table public\.(\w+) add column if not exists (\w+) (.*?);\s*$', ln, re.I)
        if m:
            tb = m.group(1)
            if tb not in tabelas:
                tabelas[tb] = {'desc': 'Tabela do CRM; só se listam as colunas acrescentadas pelo esboço.', 'itens': []}
                ordem.insert(0, tb)
            tabelas[tb]['itens'].append((m.group(2) + ' ' + m.group(3), ''))
    print(f'<!-- Gerado por tools/gerar_dicionario.py a partir de {Path(path).name}: {len(ordem)} tabelas -->\n')
    for nome in ordem:
        t = tabelas[nome]
        cols, restr_tab = [], []
        for item, com in t['itens']:
            if CONSTRAINT_START.match(item):
                restr_tab.append(re.sub(r'\s+', ' ', item))
            else:
                c = parse_col(item)
                if c:
                    cols.append((c, com))
        print(f'### Tabela `{nome}`\n')
        print(f'Descrição: {t["desc"] or "Por descrever"}\n')
        print('| Coluna | Tipo | Nulo | Descrição | Restrição | Pessoal ou sensível |')
        print('|---|---|---|---|---|---|')
        for (n, tipo, nulo, restr), com in cols:
            r = '; '.join(restr).replace('|', '\\|') or '-'
            print(f'| `{n}` | {tipo} | {nulo} | {com or ERD_DESC.get(n) or "Por descrever"} | {r} | {pessoal(nome, n, tipo)} |')
        if restr_tab:
            print('\nRestrições de tabela:\n')
            for r in restr_tab:
                r = r if len(r) <= 220 else r[:217] + '...'
                print('- `' + r.replace('|', '\\|') + '`')
        print()


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf8')
    main(sys.argv[1] if len(sys.argv) > 1 else str(Path(__file__).resolve().parent.parent / 'schema-preliminar.sql'))

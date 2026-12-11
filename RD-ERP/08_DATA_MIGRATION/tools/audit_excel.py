#!/usr/bin/env python3
"""Auditoria estrutural segura de ficheiros Excel (RD-01, A05).

Estado: Proposto. Nao foi executado sobre nenhum ficheiro.

O que faz
  Gera um relatorio Markdown estrutural de um .xlsx/.xlsm: folhas, dimensoes,
  colunas, tipos, preenchimento, formulas, validacoes, formatacao condicional,
  macros, ligacoes externas. Nunca imprime valores de colunas sensiveis.

Garantias
  - So leitura: openpyxl com read_only=True, keep_vba=False. O ficheiro nunca
    e escrito nem alterado. Macros nunca sao executadas (openpyxl nao as corre).
  - Colunas cujo cabecalho contenha senha, password, pass, pwd, pin, token,
    utilizador ou nif (sem acentos, sem distinguir maiusculas) sao mascaradas:
    so contagens e estatisticas, nunca valores. Tambem mascaradas: login, user,
    segredo, secret, iban.
  - Nas restantes colunas so se listam valores distintos em colunas de dominio
    (estado, tipo, regime, periodicidade, servico, enquadramento), com poucos
    valores, e qualquer valor com 9 digitos e mascarado.
  - Recusa ficheiros dentro de um repositorio git (copiar para pasta isolada).

Como usar
  1. Copiar o Excel para uma pasta isolada FORA do repositorio, por exemplo
     C:\\rd-audit-tmp\\2026-12-09\\. Nunca auditar o original.
  2. Executar (a partir de fora da pasta com os ficheiros):
       python -I audit_excel.py "C:\\rd-audit-tmp\\2026-12-09\\ficheiro.xlsx" \\
              --out "C:\\rd-audit-tmp\\2026-12-09\\relatorio.md"
  3. Rever o relatorio antes de o copiar para RD-ERP/01_DISCOVERY/.
  4. Apagar a copia do Excel e os relatorios intermedios no fim.

Dependencia: openpyxl (pip install openpyxl). Nada e enviado para a rede.
"""

from __future__ import annotations

import argparse
import hashlib
import os
import re
import secrets
import sys
import unicodedata
import zipfile
from collections import Counter
from datetime import date, datetime
from pathlib import Path

try:
    from openpyxl import load_workbook
except ImportError:  # mensagem clara em vez de traceback
    sys.exit("openpyxl nao esta instalado: pip install openpyxl")

SENSITIVE_TOKENS = (
    "senha", "password", "pass", "pwd", "pin", "token", "utilizador", "nif",
    "login", "user", "segredo", "secret", "iban",
)
DOMAIN_HINTS = (
    "estado", "tipo", "regime", "periodicidade", "servico", "enquadramento",
)
MAX_DOMAIN_VALUES = 30
MAX_COLUMNS = 200
HEADER_SCAN_ROWS = 20
ERROR_VALUES = {"#REF!", "#DIV/0!", "#VALUE!", "#NAME?", "#N/A", "#NUM!", "#NULL!"}
NINE_DIGITS = re.compile(r"^\D*\d{9}\D*$")
DATE_TEXT = re.compile(r"^\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}$")


def norm(text: object) -> str:
    s = unicodedata.normalize("NFKD", str(text))
    s = "".join(c for c in s if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9]+", "", s.lower())


def is_sensitive(header: str) -> bool:
    h = norm(header)
    return any(t in h for t in SENSITIVE_TOKENS)


def is_domain(header: str) -> bool:
    h = norm(header)
    return any(t in h for t in DOMAIN_HINTS)


def is_nif_header(header: str) -> bool:
    return "nif" in norm(header)


def nif_valid(value: object) -> bool:
    """Digito de controlo mod 11 (ver MIGRATION_STRATEGY.md, secao 5)."""
    digits = re.sub(r"\D", "", str(value))
    if len(digits) != 9:
        return False
    total = sum(int(d) * w for d, w in zip(digits[:8], range(9, 1, -1)))
    r = total % 11
    expected = 0 if r in (0, 1) else 11 - r
    return expected == int(digits[8])


def inside_git_repo(path: Path) -> bool:
    for parent in [path.parent, *path.parent.parents]:
        if (parent / ".git").exists():
            return True
    return False


def kind(value: object) -> str:
    if value is None or (isinstance(value, str) and not value.strip()):
        return "vazio"
    if isinstance(value, bool):
        return "booleano"
    if isinstance(value, (int, float)):
        return "numero"
    if isinstance(value, (datetime, date)):
        return "data"
    if isinstance(value, str):
        if value.startswith("="):
            return "formula"
        if value.strip() in ERROR_VALUES:
            return "erro"
        if DATE_TEXT.match(value.strip()):
            return "data_em_texto"
        return "texto"
    return "outro"


def inspect_zip(path: Path) -> dict:
    """Metadados estruturais lidos do ZIP, sem abrir celulas nem executar nada."""
    info = {
        "vba": False, "external_links": 0, "pivot_tables": 0, "connections": False,
        "sheet_states": {}, "defined_names": 0, "per_sheet": {}, "encrypted_or_invalid": False,
    }
    try:
        with zipfile.ZipFile(path) as z:
            names = z.namelist()
            info["vba"] = any(n.lower().endswith("vbaproject.bin") for n in names)
            info["external_links"] = sum(1 for n in names if n.startswith("xl/externalLinks/") and n.endswith(".xml"))
            info["pivot_tables"] = sum(1 for n in names if n.startswith("xl/pivotTables/") and n.endswith(".xml"))
            info["connections"] = "xl/connections.xml" in names
            wb_xml = z.read("xl/workbook.xml").decode("utf-8", "replace") if "xl/workbook.xml" in names else ""
            for m in re.finditer(r"<sheet\b[^>]*>", wb_xml):
                tag = m.group(0)
                nm = re.search(r'name="([^"]*)"', tag)
                st = re.search(r'state="([^"]*)"', tag)
                if nm:
                    info["sheet_states"][nm.group(1)] = st.group(1) if st else "visible"
            info["defined_names"] = len(re.findall(r"<definedName\b", wb_xml))
            # mapear folhas para ficheiros pela ordem declarada
            sheet_files = sorted(
                (n for n in names if re.match(r"xl/worksheets/sheet\d+\.xml$", n)),
                key=lambda n: int(re.search(r"(\d+)", n.rsplit("/", 1)[1]).group(1)),
            )
            order = list(info["sheet_states"].keys())
            for idx, fname in enumerate(sheet_files):
                xml = z.read(fname).decode("utf-8", "replace")
                label = order[idx] if idx < len(order) else fname
                info["per_sheet"][label] = {
                    "merged": len(re.findall(r"<mergeCell\b", xml)),
                    "data_validations": len(re.findall(r"<dataValidation\b", xml)),
                    "cond_formats": len(re.findall(r"<cfRule\b", xml)),
                    "hidden_cols": len(re.findall(r'<col\b[^>]*hidden="(?:1|true)"', xml)),
                    "hidden_rows": len(re.findall(r'<row\b[^>]*hidden="(?:1|true)"', xml)),
                    "protected": "<sheetProtection" in xml,
                }
    except (zipfile.BadZipFile, KeyError):
        info["encrypted_or_invalid"] = True
    return info


def find_header(rows: list[tuple]) -> int | None:
    for i, row in enumerate(rows):
        filled = [c for c in row if kind(c) != "vazio"]
        if len(filled) >= 2:
            return i
    return None


def audit_sheet(ws_f, ws_v, salt: bytes) -> dict:
    """Uma passagem em modo so leitura (formulas) e outra com valores em cache."""
    head_rows = []
    for i, row in enumerate(ws_f.iter_rows(values_only=True)):
        head_rows.append(row)
        if i + 1 >= HEADER_SCAN_ROWS:
            break
    hidx = find_header(head_rows)
    if hidx is None:
        return {"empty": True}
    headers = [("" if c is None else str(c).strip()) for c in head_rows[hidx][:MAX_COLUMNS]]
    ncols = len(headers)
    cols = [
        {
            "name": headers[j] or f"(sem nome {j + 1})",
            "sensitive": is_sensitive(headers[j]) if headers[j] else False,
            "kinds": Counter(),
            "digests": Counter(),
            "values": Counter(),
            "nif_valid": 0,
            "nif_invalid": 0,
        }
        for j in range(ncols)
    ]
    formulas = 0
    external_refs = 0
    data_rows = 0
    blank_rows = 0
    for ridx, row in enumerate(ws_f.iter_rows(values_only=True)):
        if ridx <= hidx:
            continue
        cells = row[:ncols]
        if all(kind(c) == "vazio" for c in cells):
            blank_rows += 1
            continue
        data_rows += 1
        for j, c in enumerate(cells):
            col = cols[j]
            k = kind(c)
            col["kinds"][k] += 1
            if k == "formula":
                formulas += 1
                if "[" in str(c):
                    external_refs += 1
                continue
            if k == "vazio":
                continue
            if col["sensitive"]:
                # so hash com sal aleatorio por execucao, para contar repeticoes
                h = hashlib.sha256(salt + str(c).encode("utf-8", "replace")).hexdigest()
                col["digests"][h] += 1
                if is_nif_header(col["name"]):
                    if nif_valid(c):
                        col["nif_valid"] += 1
                    else:
                        col["nif_invalid"] += 1
            elif is_domain(col["name"]) and k in ("texto", "numero"):
                col["values"][str(c).strip()] += 1
    # segunda passagem: valores em cache das formulas
    formula_uncached = 0
    formula_errors = 0
    if formulas:
        for ridx, (rf, rv) in enumerate(zip(ws_f.iter_rows(values_only=True), ws_v.iter_rows(values_only=True))):
            if ridx <= hidx:
                continue
            for cf, cv in zip(rf[:ncols], rv[:ncols]):
                if isinstance(cf, str) and cf.startswith("="):
                    if cv is None:
                        formula_uncached += 1
                    elif isinstance(cv, str) and cv.strip() in ERROR_VALUES:
                        formula_errors += 1
    return {
        "empty": False, "header_row": hidx + 1, "headers": headers, "cols": cols,
        "data_rows": data_rows, "blank_rows": blank_rows, "formulas": formulas,
        "external_refs": external_refs, "formula_uncached": formula_uncached,
        "formula_errors": formula_errors,
    }


def mask_value(v: str) -> str:
    return "[MASCARADO]" if NINE_DIGITS.match(v) else v.replace("|", "/")[:60]


def render(path: Path, sha: str, zinfo: dict, sheets: dict, ws_dims: dict) -> str:
    out: list[str] = []
    w = out.append
    w(f"# Relatorio estrutural: {path.name}")
    w("")
    w("Estado: Por validar")
    w("")
    w(f"Gerado em {datetime.now().strftime('%Y-%m-%d %H:%M')} por audit_excel.py. SHA-256 do ficheiro: `{sha}`.")
    w("Valores de colunas sensiveis (senha, password, pass, pwd, pin, token, utilizador, nif e afins) nunca sao impressos.")
    w("")
    w("## Ficheiro")
    w("")
    w(f"- Macros VBA presentes: {'SIM (risco)' if zinfo['vba'] else 'nao'}")
    w(f"- Ligacoes externas: {zinfo['external_links']}")
    w(f"- Tabelas dinamicas: {zinfo['pivot_tables']}")
    w(f"- Ligacoes de dados: {'sim' if zinfo['connections'] else 'nao'}")
    w(f"- Nomes definidos: {zinfo['defined_names']}")
    if zinfo["encrypted_or_invalid"]:
        w("- Aviso: estrutura ZIP ilegivel (ficheiro cifrado, corrompido ou formato antigo .xls).")
    w("")
    w("## Folhas")
    w("")
    w("| Folha | Visibilidade | Linhas x colunas (usadas) | Celulas fundidas | Validacoes | Formatacao condicional | Colunas ocultas | Linhas ocultas | Protegida |")
    w("|---|---|---|---|---|---|---|---|---|")
    for name in sheets:
        z = zinfo["per_sheet"].get(name, {})
        w(
            f"| {name.replace('|', '/')} | {zinfo['sheet_states'].get(name, '?')} | {ws_dims.get(name, '?')} | "
            f"{z.get('merged', '?')} | {z.get('data_validations', '?')} | {z.get('cond_formats', '?')} | "
            f"{z.get('hidden_cols', '?')} | {z.get('hidden_rows', '?')} | {'sim' if z.get('protected') else 'nao'} |"
        )
    w("")
    for name, res in sheets.items():
        w(f"## Folha: {name.replace('|', '/')}")
        w("")
        if res.get("empty"):
            w("Sem cabecalho detetavel nas primeiras linhas.")
            w("")
            continue
        w(f"- Linha de cabecalho detetada: {res['header_row']}")
        w(f"- Linhas de dados: {res['data_rows']} (linhas em branco no meio: {res['blank_rows']})")
        w(f"- Formulas: {res['formulas']} (com referencia externa: {res['external_refs']}, "
          f"sem valor em cache: {res['formula_uncached']}, com erro: {res['formula_errors']})")
        w("")
        w("| Coluna | Sensivel | Preenchidas | % | Tipos |")
        w("|---|---|---|---|---|")
        total = max(res["data_rows"], 1)
        for c in res["cols"]:
            filled = sum(n for k, n in c["kinds"].items() if k != "vazio")
            kinds = ", ".join(f"{k}:{n}" for k, n in sorted(c["kinds"].items()) if k != "vazio") or "-"
            w(f"| {c['name'].replace('|', '/')} | {'SIM (mascarada)' if c['sensitive'] else 'nao'} | {filled} | "
              f"{round(100 * filled / total)}% | {kinds} |")
        w("")
        sens = [c for c in res["cols"] if c["sensitive"]]
        if sens:
            w("Colunas sensiveis (so estatisticas):")
            w("")
            w("| Coluna | Valores nao vazios | Valores distintos | Valores repetidos (grupos) | NIF validos | NIF invalidos |")
            w("|---|---|---|---|---|---|")
            for c in sens:
                nonempty = sum(c["digests"].values())
                distinct = len(c["digests"])
                dup_groups = sum(1 for n in c["digests"].values() if n > 1)
                nv = c["nif_valid"] if is_nif_header(c["name"]) else "n/a"
                ni = c["nif_invalid"] if is_nif_header(c["name"]) else "n/a"
                w(f"| {c['name'].replace('|', '/')} | {nonempty} | {distinct} | {dup_groups} | {nv} | {ni} |")
            w("")
        doms = [c for c in res["cols"] if not c["sensitive"] and c["values"]]
        if doms:
            w("Valores distintos em colunas de dominio (para normalizacao de estados):")
            w("")
            for c in doms:
                if len(c["values"]) > MAX_DOMAIN_VALUES:
                    w(f"- {c['name']}: {len(c['values'])} valores distintos (demasiados para listar)")
                else:
                    items = "; ".join(f"{mask_value(v)} ({n})" for v, n in c["values"].most_common())
                    w(f"- {c['name']}: {items}")
            w("")
    w("## Notas")
    w("")
    w("- Estados guardados so por cor nao sao visiveis neste relatorio: rever formatacao a mao.")
    w("- Comentarios de celulas, imagens e objetos nao foram inspecionados.")
    w("- Rever este relatorio antes de o guardar no repositorio e apagar as copias no fim.")
    return "\n".join(out) + "\n"


def main() -> int:
    ap = argparse.ArgumentParser(description="Auditoria estrutural segura de Excel (so leitura).")
    ap.add_argument("ficheiro", type=Path, help="copia do .xlsx/.xlsm numa pasta isolada fora do repositorio")
    ap.add_argument("--out", type=Path, required=True, help="caminho do relatorio Markdown a gerar")
    args = ap.parse_args()

    src = args.ficheiro.resolve()
    if not src.is_file() or src.suffix.lower() not in (".xlsx", ".xlsm"):
        sys.exit("Indique um ficheiro .xlsx ou .xlsm existente (.xls antigo nao e suportado).")
    if inside_git_repo(src):
        sys.exit("Recusado: o ficheiro esta dentro de um repositorio git. Use uma copia numa pasta isolada.")
    out = args.out.resolve()
    if out == src:
        sys.exit("O relatorio nao pode substituir o ficheiro de origem.")
    if out.exists():
        sys.exit("O ficheiro de saida ja existe. Escolha outro caminho.")

    sha = hashlib.sha256(src.read_bytes()).hexdigest()
    zinfo = inspect_zip(src)
    salt = secrets.token_bytes(16)

    wb_f = load_workbook(src, read_only=True, data_only=False, keep_vba=False)
    wb_v = load_workbook(src, read_only=True, data_only=True, keep_vba=False)
    sheets: dict[str, dict] = {}
    dims: dict[str, str] = {}
    try:
        for name in wb_f.sheetnames:
            ws_f, ws_v = wb_f[name], wb_v[name]
            try:
                dims[name] = f"{ws_f.max_row} x {ws_f.max_column}"
            except Exception:
                dims[name] = "?"
            sheets[name] = audit_sheet(ws_f, ws_v, salt)
    finally:
        wb_f.close()
        wb_v.close()

    out.write_text(render(src, sha, zinfo, sheets, dims), encoding="utf-8")
    print(f"Relatorio escrito em {out}")
    print("Reveja-o antes de o copiar para o repositorio e apague as copias no fim.")
    return 0


if __name__ == "__main__":
    sys.exit(main())

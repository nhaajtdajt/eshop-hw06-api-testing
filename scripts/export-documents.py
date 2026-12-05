import argparse
import json
import os
import re
from collections import Counter
from pathlib import Path
from xml.sax.saxutils import escape

from docx import Document
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.utils import get_column_letter
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Image, PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


ROOT = Path(__file__).resolve().parents[1]
NAME = "Trương Nhật Đạt"
STUDENT_ID = "23120231"


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def add_sheet(workbook, title, headers, widths, rows, row_height=46):
    sheet = workbook.create_sheet(title)
    sheet.append(headers)
    for row in rows:
        sheet.append(row)
    sheet.freeze_panes = "C2" if len(headers) > 2 else "A2"
    sheet.auto_filter.ref = sheet.dimensions
    sheet.sheet_view.showGridLines = False
    sheet.row_dimensions[1].height = 27
    sheet.sheet_format.defaultRowHeight = row_height
    for cell in sheet[1]:
        cell.fill = PatternFill("solid", fgColor="163653")
        cell.font = Font(color="FFFFFF", bold=True)
        cell.alignment = Alignment(vertical="center", wrap_text=True)
    for col, width in enumerate(widths, 1):
        sheet.column_dimensions[get_column_letter(col)].width = width
    for index, row in enumerate(sheet.iter_rows(min_row=2), 2):
        for cell in row:
            cell.alignment = Alignment(wrap_text=True, vertical="top")
            if index % 2 == 0:
                cell.fill = PatternFill("solid", fgColor="ECF3FA")
            if cell.value in ("PASS", "FAIL"):
                cell.font = Font(bold=True, color="196342" if cell.value == "PASS" else "A22D2A")
    return sheet


def write_workbook(path, cases, run):
    workbook = Workbook()
    workbook.remove(workbook.active)
    executed = {row["id"]: row for row in run["cases"]}
    summary_rows = []
    for group in ("A", "B", "C"):
        selected = [case for case in cases if case["group"] == group]
        results = Counter(executed[case["id"]]["status"] for case in selected)
        summary_rows.append([group, len(selected), 0, results["PASS"] + results["FAIL"],
                             results["PASS"], results["FAIL"], len({case["defect"] for case in selected if case["defect"]})])
    summary_rows.append(["Tổng", *(sum(row[i] for row in summary_rows) for i in range(1, 7))])
    sheet = add_sheet(workbook, "Summary",
                      ["Pool", "AI tạo", "Sinh viên tự thêm", "Đã chạy", "Pass", "Fail", "Bug có bằng chứng"],
                      [18, 14, 22, 14, 14, 14, 24], summary_rows, 24)
    for row in [
        ["Engine", run["engine"]],
        ["UTC run", run["startedAt"]],
        ["SUT", run["sutCommit"]],
        ["URL kiểm thử", run["baseUrl"]],
        ["Sinh viên", f"{NAME} · {STUDENT_ID}"],
    ]:
        sheet.append(row)
        sheet.merge_cells(start_row=sheet.max_row, start_column=2, end_row=sheet.max_row, end_column=7)
    case_rows = []
    audit_rows = []
    unspecified_status = {f"A-{number:02}" for number in range(24, 30)} | {
        f"C-{number:02}" for number in range(27, 33)
    }
    unspecified_body_validation = {f"B-{number:02}" for number in range(23, 34)}
    for case in cases:
        result = executed[case["id"]]
        inputs = []
        checks = []
        for step in case["steps"]:
            entry = f'{step["method"]} {step["path"]}'
            if step.get("query"):
                entry += "\nQuery: " + json.dumps(dict(step["query"]), ensure_ascii=False)
            if step.get("account"):
                entry += "\nFixture: " + step["account"]
            if "body" in step:
                entry += "\n" + json.dumps(step["body"], ensure_ascii=False)
            inputs.append(entry)
            checks.append("; ".join(check["label"] for check in step["checks"]))
        case_rows.append([
            case["id"], case["group"], case["title"], case["dimension"], case["reference"],
            "\n\n".join(inputs), "\n\n".join(checks), result["status"], "\n".join(result["actual"]),
            "\n".join(result["failedChecks"]), case["defect"],
        ])
        review = case["review"]
        note = ""
        if case["id"] in unspecified_status:
            note = "Cần chốt oracle. Đặc tả không quy định 4xx cho lớp ID này."
        elif case["id"] in unspecified_body_validation:
            note = "Cần chốt oracle. Đặc tả nêu mẫu body, chưa nêu đầy đủ phản hồi lỗi."
        elif result["status"] == "FAIL" and case["defect"]:
            note = f'Mở báo cáo bug {case["defect"]} và so sánh hậu điều kiện.'
        elif result["status"] == "FAIL":
            note = "Đối chiếu quy tắc số lượng. B-16 có thêm bước đọc lại giỏ."
        audit_rows.append([case["id"], review["original"], result["status"], case["reference"], note,
                           None, None, None, review["verdict"], review["reason"], review["change"]])
    case_sheet = add_sheet(workbook, "Test Cases",
                           ["Case ID", "Pool", "Tên ca", "Kỹ thuật", "Nguồn oracle", "Request và đầu vào",
                            "Kiểm tra dự kiến", "Kết quả", "HTTP thực tế", "Assertion fail", "Bug"],
                           [13, 8, 47, 17, 35, 60, 66, 14, 49, 45, 14], case_rows, 58)
    for row, case in enumerate(cases, 2):
        if len(case["steps"]) > 1:
            case_sheet.row_dimensions[row].height = 40 * len(case["steps"])
    review_sheet = add_sheet(workbook, "AI Review",
                             ["Case ID", "Đầu ra / giả định AI", "Newman", "Căn cứ FR / API", "Ghi chú đối chiếu",
                              "Verdict của sinh viên", "Lý do của sinh viên", "Điều chỉnh",
                              "Đề xuất của AI", "Lý do đề xuất", "AI đề nghị sửa"],
                             [13, 36, 12, 24, 43, 23, 45, 45, 19, 46, 43], audit_rows, 56)
    verdicts = DataValidation(type="list", formula1='"VALID,INVALID,INCOMPLETE"', allow_blank=True)
    verdicts.showErrorMessage = True
    review_sheet.add_data_validation(verdicts)
    verdicts.add(f"F2:F{review_sheet.max_row}")
    for row in review_sheet.iter_rows(min_row=2, min_col=6, max_col=8):
        for cell in row:
            cell.fill = PatternFill("solid", fgColor="FFF4D6")
    add_sheet(workbook, "Student Extensions",
              ["Case ID", "Pool", "Mô tả của sinh viên", "FR/SEC", "Trạng thái đầu và input",
               "Kỳ vọng kiểm tra được", "Vì sao AI bỏ sót", "Kết quả thực thi"],
              [21, 8, 45, 18, 55, 53, 45, 26],
              [[f"{pool}-ST-{index:02}", pool, None, None, None, None, None, None]
               for pool in ("A", "B", "C") for index in range(1, 6)])
    workbook.save(path)


def render_pdfs(output):
    fontdir = Path(os.environ.get("WINDIR", "C:/Windows")) / "Fonts"
    for name, path in (("CourseText", "arial.ttf"), ("CourseBold", "arialbd.ttf"), ("CourseItalic", "ariali.ttf")):
        pdfmetrics.registerFont(TTFont(name, str(fontdir / path)))
    pdfmetrics.registerFontFamily("CourseText", normal="CourseText", bold="CourseBold", italic="CourseItalic",
                                  boldItalic="CourseBold")
    default = getSampleStyleSheet()
    navy = colors.HexColor("#163653")
    styles = {
        "title": ParagraphStyle("Title", parent=default["Title"], fontName="CourseBold",
                                fontSize=20, leading=24, textColor=navy, alignment=TA_CENTER, spaceAfter=12),
        "heading": ParagraphStyle("Heading", parent=default["Heading2"], fontName="CourseBold",
                                  fontSize=12, leading=15, textColor=navy, spaceBefore=10, spaceAfter=6),
        "text": ParagraphStyle("Text", parent=default["BodyText"], fontName="CourseText",
                               fontSize=10.3, leading=13.5, spaceAfter=4),
        "table": ParagraphStyle("Table", parent=default["BodyText"], fontName="CourseText",
                                fontSize=9.4, leading=13),
    }

    def formatted(value):
        value = escape(value.replace("`", ""))
        value = re.sub(r'\[([^\]]+)\]\((https://[^\s")]+)\)', r'<link href="\2" color="#155085">\1</link>', value)
        value = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", value)
        return re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", value)

    def footer(canvas, page):
        canvas.setFont("CourseText", 8)
        canvas.setFillColor(navy)
        canvas.drawString(46, 28, "HW06 · EShop API testing · 23120231")
        canvas.drawRightString(A4[0] - 46, 28, str(page.page))

    def to_pdf(name, markdown, screenshots=()):
        story, table_rows = [], []

        def flush_table():
            if table_rows:
                columns = len(table_rows[0])
                table = Table(table_rows.copy(), colWidths=[(A4[0] - 92) / columns] * columns, repeatRows=1)
                table.setStyle(TableStyle([("ROWBACKGROUNDS", (0, 0), (-1, -1), [colors.white, colors.HexColor("#EDF4FA")]),
                                           ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#D8E7F4")),
                                           ("VALIGN", (0, 0), (-1, -1), "TOP"),
                                           ("LINEBELOW", (0, 0), (-1, -1), 0.25, colors.HexColor("#CFDCE5"))]))
                story.extend([table, Spacer(1, 8)])
                table_rows.clear()

        for raw in markdown.splitlines():
            if raw.startswith("|"):
                cells = [cell.strip() for cell in raw.strip("|").split("|")]
                if not all(re.fullmatch(r":?-+:?", cell) for cell in cells):
                    table_rows.append([Paragraph(formatted(cell), styles["table"]) for cell in cells])
                continue
            flush_table()
            if not raw.strip():
                continue
            if raw.startswith("# "):
                story.append(Paragraph(formatted(raw[2:]), styles["title"]))
            elif raw.startswith("##"):
                if name == "Report.pdf" and raw.startswith("## AI Audit Report"):
                    story.append(PageBreak())
                story.append(Paragraph(formatted(raw.lstrip("# ")), styles["heading"]))
            else:
                story.append(Paragraph(formatted(raw), styles["text"]))
        flush_table()
        for title, filename in screenshots:
            picture = ROOT / "evidence" / filename
            story.extend([PageBreak(), Paragraph(title, styles["heading"]),
                          Image(str(picture), width=A4[0] - 104, height=480, kind="proportional")])
        doc = SimpleDocTemplate(str(output / name), pagesize=A4, topMargin=43, leftMargin=46,
                                rightMargin=46, bottomMargin=46, title=name.removesuffix(".pdf"),
                                author=NAME)
        doc.build(story, onFirstPage=footer, onLaterPages=footer)

    screenshots = {
        "CI-CD.pdf": [("GitHub Actions · ci-pass · 28/28 pass", "github/actions-ci-pass.png"),
                      ("GitHub Actions · ci-fail · A-01 fail", "github/actions-ci-fail.png")],
        "Bug-Report.pdf": [(f"GitHub Issue #{number} · HW06-0{number}", f"github/issue-HW06-0{number}.png")
                           for number in range(1, 4)]
                          + [("Newman · HW06-04 checkout", "screenshots/HW06-04-newman.png")],
    }
    for markdown, pdf in (("report.md", "Report.pdf"), ("cicd.md", "CI-CD.pdf"),
                          ("bug-report.md", "Bug-Report.pdf"), ("ai-audit-draft.md", "AI-Audit.pdf"),
                          ("ai-critique-draft.md", "AI-Critique.pdf")):
        source = (ROOT / "docs" / markdown).read_text(encoding="utf-8")
        if markdown == "report.md":
            source += "\n\n" + (ROOT / "docs" / "ai-audit-draft.md").read_text(encoding="utf-8").replace(
                "# AI Audit Report", "## AI Audit Report", 1)
        to_pdf(pdf, source, screenshots.get(pdf, ()))


def set_fields(table, values):
    for row in table.rows:
        cells = row.cells
        field = cells[0].text.strip().rstrip(":")
        if field in values and len(cells) == 2:
            cells[1].paragraphs[0].add_run(values[field])


def write_forms(output, templates, cases):
    audit_path = next(file for file in templates.glob("*.docx") if file.name.startswith("[AI-02]"))
    disclosure_path = next(file for file in templates.glob("*.docx") if file.name.startswith("[AI-03]"))
    values = {"Student name (printed)": NAME, "Student name": NAME, "Student ID": STUDENT_ID,
              "Assignment ID (e.g., HW#00, HW#02)": "HW06", "Assignment ID": "HW06",
              "Assignment Title": "API Testing – EShop"}
    audit = Document(audit_path)
    set_fields(audit.tables[0], values)
    set_fields(audit.tables[-1], values)
    audit.tables[0].rows[6].cells[1].paragraphs[0].add_run("ChatGPT/Codex")
    for run in audit.tables[0].rows[7].cells[1].paragraphs[0].runs:
        run.text = run.text.replace("[ ] Yes", "[x] Yes")
    draft_rows = [
        ["ChatGPT/Codex · 05/12/2026\nExact inputs in the private prompt log.",
         "105 generated test cases in Excel and postman/cases.json.", "Student review pending",
         "Check the FR, SEC, fixture and endpoint oracle on each row.", "See the AI Review sheet."],
        ["ChatGPT/Codex · 05/12/2026\nSame HW06 implementation request.",
         "Postman collection, scripts, local results, and CI workflow.", "Student review pending",
         "Compare Newman findings against the SUT specification.", "Newman on localhost. See evidence/newman-full/."],
        ["ChatGPT/Codex · 05/12/2026\nSame HW06 implementation request.",
         "Report, defect summaries, pseudocode draft, and AI Critique draft.", "Student review pending",
         "The diagram and the personal review require student input.", "No signature entered."],
    ]
    for row, values_for_row in zip(audit.tables[1].rows[2:], draft_rows):
        for cell, value in zip(row.cells, values_for_row):
            cell.text = value
    for row in [audit.tables[1].rows[1], *audit.tables[1].rows[5:]]:
        row._tr.getparent().remove(row._tr)
    conclusion = (
        "AI was effective at turning separate requirements into a traceable collection with reusable fixtures, "
        "stable case IDs and repeatable Newman checks. Its weakest decisions were about response codes and exact "
        "response shapes that the specification did not fully define. For example, a missing product ID returned "
        "HTTP 200, while the proposed oracle expected 4xx without a documented error contract. A cart write also "
        "required a separate read to verify that duplicate item rows were merged. A useful review process compares "
        "each expectation with its source, marks assumptions and checks persisted state. The test results then show "
        "which differences have evidence strong enough to report as defects."
    )
    audit.paragraphs[20].clear().add_run(conclusion)
    for paragraph in audit.paragraphs[21:26]:
        paragraph._element.getparent().remove(paragraph._element)
    audit.add_paragraph(f"AI draft inventory: {len(cases)} cases. Student review and signature pending.")
    disclosure = Document(disclosure_path)
    set_fields(disclosure.tables[0], values)
    set_fields(disclosure.tables[-1], values)
    category = disclosure.tables[0].rows[4].cells[1].paragraphs[0]
    category.clear().add_run("Category 4 (AI-Assisted Production, HW06 policy: Open)")
    checklist = disclosure.paragraphs[14]
    checked = checklist.text
    for stage in ("brainstorming", "outlining", "drafting", "feedback", "revision", "coding", "data analysis"):
        checked = checked.replace(f"[ ] {stage}", f"[x] {stage}")
    checklist.clear().add_run(checked)
    answers = {
        10: "ChatGPT/Codex.",
        15: "Test brainstorming and outlining, drafting, coding, and analysis of backend test results.",
        20: "See the private appendix at ai/prompt-log.md for the recorded prompts.",
        26: "AI assisted with 105 draft tests, the collection, runner, CI configuration, and report drafting.",
        32: "AI-assisted verification compared the cases to the SUT specification and ran the pinned backend.",
        33: "Newman ran 105 cases on localhost. Personal review and signatures are pending.",
        38: "OpenAI. (2026). ChatGPT/Codex [AI assistant]. https://chatgpt.com/",
    }
    for index, answer in answers.items():
        paragraph = disclosure.paragraphs[index]
        if not re.fullmatch(r"_+", paragraph.text.strip()):
            raise ValueError(f"Expected blank line {index} in AI-03 template")
        paragraph.clear()
        paragraph.add_run(answer)
    for document, filename in ((audit, "AI-02_Audit_Form_DRAFT.docx"),
                               (disclosure, "AI-03_Disclosure_Form_DRAFT.docx")):
        signature = next(p for p in document.paragraphs if p.text.strip() == "Signature")
        signature.paragraph_format.keep_with_next = True
        for row in document.tables[-1].rows[:-1]:
            for cell in row.cells:
                for paragraph in cell.paragraphs:
                    paragraph.paragraph_format.keep_with_next = True
        document.save(output / filename)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--templates", type=Path, required=True)
    args = parser.parse_args()
    output = args.output.resolve()
    output.mkdir(parents=True, exist_ok=True)
    cases = read_json(ROOT / "postman" / "cases.json")
    run = read_json(ROOT / "evidence" / "newman-full" / "results.json")
    write_workbook(output / "HW06_Test_Cases.xlsx", cases, run)
    render_pdfs(output)
    write_forms(output, args.templates, cases)


if __name__ == "__main__":
    main()

"""تصدير حجوزات ميدكير لملف إكسل كامل: حجوزات، حسابات مالية، حسابات ممرضين،
مؤشرات برسوم بيانية، وصفحة إعدادات للنسب. البيانات بتيجي من المتصفح (اللوحة)
والملف بيتبني هنا بمعادلات إكسل حقيقية."""

import io
import json
from datetime import datetime
from http.server import BaseHTTPRequestHandler

from openpyxl import Workbook
from openpyxl.chart import BarChart, LineChart, PieChart, Reference
from openpyxl.formatting.rule import CellIsRule, DataBarRule, ColorScaleRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

NAVY = '0F5B84'
TEAL = '0E8F86'
LIGHT = 'EAF4F8'
GREY = 'F4F7F9'
BORDER = 'D6E2EA'
MONEY = '#,##0.00" ج.م"'
PCT = '0.0%'

thin = Side(style='thin', color=BORDER)
box = Border(left=thin, right=thin, top=thin, bottom=thin)


def style_header(ws, row, count, fill=NAVY):
    for col in range(1, count + 1):
        cell = ws.cell(row=row, column=col)
        cell.font = Font(bold=True, color='FFFFFF', size=11, name='Calibri')
        cell.fill = PatternFill('solid', fgColor=fill)
        cell.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
        cell.border = box
    ws.row_dimensions[row].height = 32


def title(ws, row, text, span):
    cell = ws.cell(row=row, column=1, value=text)
    cell.font = Font(bold=True, size=14, color=NAVY)
    ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=span)
    ws.row_dimensions[row].height = 26


def num(value):
    try:
        if value in (None, ''):
            return 0
        return float(value)
    except (TypeError, ValueError):
        return 0


def build(rows, settings):
    commission = num(settings.get('commission')) or 20
    urgent_pct = num(settings.get('urgent_fee_pct'))
    if not urgent_pct:
        urgent_pct = 50

    wb = Workbook()

    # ---------------- الإعدادات ----------------
    st = wb.active
    st.title = 'الإعدادات'
    st.sheet_view.rightToLeft = True

    title(st, 1, 'إعدادات الحساب — غيّر القيم هنا وتتحدث كل الصفحات', 3)

    st['A3'] = 'البند'
    st['B3'] = 'القيمة'
    st['C3'] = 'ملاحظة'
    style_header(st, 3, 3)

    rows_settings = [
        ('نسبة عمولة ميدكير %', commission, 'النسبة اللي بتتخصم من كل حجز كعمولة للشركة'),
        ('رسوم الطلب العاجل %', urgent_pct, 'نسبة من سعر الخدمة تتضاف على الطلبات العاجلة'),
        ('أجر الممرض الافتراضي (ج.م)', num(settings.get('nurse_wage')) or 100, 'يستخدم لو الحجز مالوش أجر محدد'),
        ('العملة', 'الجنيه المصري (ج.م)', 'العملة المستخدمة في كل الملف'),
    ]
    for i, (label, value, note) in enumerate(rows_settings, start=4):
        st.cell(row=i, column=1, value=label).font = Font(bold=True)
        st.cell(row=i, column=2, value=value)
        st.cell(row=i, column=3, value=note).font = Font(color='6B7B88', size=10)
        for col in range(1, 4):
            st.cell(row=i, column=col).border = box
        if 'نسبة' in label:
            st.cell(row=i, column=2).number_format = '0.0'

    lists = [
        ('طرق الدفع', ['cash', 'wallet', 'card', 'transfer']),
        ('حالات الدفع', ['unpaid', 'partial', 'paid', 'refunded']),
        ('حالات الحجوزات', ['received', 'confirmed', 'on_the_way', 'done', 'cancelled']),
        ('حالات الاسترداد', ['', 'requested', 'approved', 'rejected', 'done']),
    ]
    col = 5
    for head, values in lists:
        cell = st.cell(row=3, column=col, value=head)
        cell.font = Font(bold=True, color='FFFFFF')
        cell.fill = PatternFill('solid', fgColor=TEAL)
        cell.alignment = Alignment(horizontal='center')
        cell.border = box
        for i, value in enumerate(values, start=4):
            c = st.cell(row=i, column=col, value=value)
            c.border = box
        col += 1

    st.column_dimensions['A'].width = 30
    st.column_dimensions['B'].width = 18
    st.column_dimensions['C'].width = 52
    for letter in ('E', 'F', 'G', 'H'):
        st.column_dimensions[letter].width = 16

    COMMISSION_CELL = 'الإعدادات!$B$4'
    URGENT_CELL = 'الإعدادات!$B$5'
    WAGE_CELL = 'الإعدادات!$B$6'

    # ---------------- الحجوزات ----------------
    ws = wb.create_sheet('الحجوزات', 0)
    ws.sheet_view.rightToLeft = True

    headers = [
        'كود الحجز', 'الاسم', 'الموبايل', 'العمر', 'الخدمة', 'نوع الطلب', 'المدة',
        'الممرض المطلوب', 'الممرض المسؤول', 'العنوان', 'التاريخ', 'الوقت',
        'حالة الحجز', 'سعر الخدمة', 'رسوم الطلب العاجل', 'الخصم', 'إجمالي الحجز',
        'المبلغ المدفوع', 'المبلغ المتبقي', 'طريقة الدفع', 'حالة الدفع',
        'أجر الممرض', 'نسبة عمولة ميدكير', 'قيمة العمولة', 'المصروفات الإضافية',
        'صافي ربح ميدكير', 'تقييم العميل', 'مصدر الحجز', 'تاريخ إتمام الخدمة',
        'حالة الاسترداد', 'المبلغ المسترد', 'ملاحظات', 'ملاحظات الإدارة', 'تاريخ الطلب',
    ]

    title(ws, 1, 'حجوزات ميدكير — كل الأعمدة المحسوبة بمعادلات تلقائية', len(headers))

    head_row = 2
    for i, head in enumerate(headers, start=1):
        ws.cell(row=head_row, column=i, value=head)
    style_header(ws, head_row, len(headers))

    type_map = {'urgent': 'طلب عاجل', 'scheduled': 'موعد محدد'}
    status_map = {'received': 'تم استلام الطلب', 'confirmed': 'تم تأكيد الموعد',
                  'on_the_way': 'الممرض في الطريق', 'done': 'تمت الخدمة', 'cancelled': 'ملغي'}
    pay_map = {'cash': 'كاش', 'wallet': 'محفظة إلكترونية', 'card': 'بطاقة', 'transfer': 'تحويل'}
    pay_status_map = {'unpaid': 'غير مدفوع', 'partial': 'مدفوع جزئيًا', 'paid': 'مدفوع', 'refunded': 'مسترد'}

    r = head_row + 1
    for b in rows:
        price = num(b.get('price'))
        urgent_fee = num(b.get('urgent_fee'))
        discount = num(b.get('discount'))
        paid = num(b.get('paid_amount'))
        wage = num(b.get('nurse_wage'))
        expenses = num(b.get('extra_expenses'))
        refund = num(b.get('refund_amount'))
        is_urgent = b.get('request_type') == 'urgent'

        ws.cell(row=r, column=1, value=b.get('code') or '')
        ws.cell(row=r, column=2, value=b.get('name') or '')
        ws.cell(row=r, column=3, value=b.get('phone') or '')
        ws.cell(row=r, column=4, value=b.get('patient_age') if b.get('patient_age') not in (None, '') else '')
        ws.cell(row=r, column=5, value=b.get('service') or '')
        ws.cell(row=r, column=6, value=type_map.get(b.get('request_type'), b.get('request_type') or ''))
        ws.cell(row=r, column=7, value=b.get('duration') or '')
        ws.cell(row=r, column=8, value=b.get('nurse') or '')
        ws.cell(row=r, column=9, value=b.get('nurse_name') or '')
        ws.cell(row=r, column=10, value=b.get('address') or '')
        ws.cell(row=r, column=11, value=b.get('scheduled_date') or '')
        ws.cell(row=r, column=12, value=b.get('scheduled_time') or '')
        ws.cell(row=r, column=13, value=status_map.get(b.get('status'), b.get('status') or ''))
        ws.cell(row=r, column=14, value=price).number_format = MONEY
        if urgent_fee:
            fee_value = urgent_fee
        elif is_urgent and price:
            fee_value = round(price * urgent_pct / 100, 2)
        else:
            fee_value = 0
        ws.cell(row=r, column=15, value=fee_value).number_format = MONEY
        ws.cell(row=r, column=16, value=discount).number_format = MONEY
        ws.cell(row=r, column=17, value=f'=N{r}+O{r}-P{r}').number_format = MONEY
        ws.cell(row=r, column=18, value=paid).number_format = MONEY
        ws.cell(row=r, column=19, value=f'=Q{r}-R{r}').number_format = MONEY
        ws.cell(row=r, column=20, value=pay_map.get(b.get('payment_method'), b.get('payment_method') or ''))
        ws.cell(row=r, column=21, value=pay_status_map.get(b.get('payment_status'), b.get('payment_status') or ''))
        ws.cell(row=r, column=22, value=wage if wage else f'={WAGE_CELL}').number_format = MONEY
        ws.cell(row=r, column=23, value=f'={COMMISSION_CELL}/100').number_format = '0.0%'
        ws.cell(row=r, column=24, value=f'=Q{r}*W{r}').number_format = MONEY
        ws.cell(row=r, column=25, value=expenses).number_format = MONEY
        ws.cell(row=r, column=26, value=f'=IF(M{r}="ملغي",0,Q{r}-X{r}-V{r}-Y{r})').number_format = MONEY
        ws.cell(row=r, column=27, value=b.get('rating') if b.get('rating') not in (None, '') else '')
        ws.cell(row=r, column=28, value=b.get('source') or 'website')
        ws.cell(row=r, column=29, value=(b.get('completed_at') or '')[:10] if b.get('completed_at') else '')
        ws.cell(row=r, column=30, value=b.get('refund_status') or '')
        ws.cell(row=r, column=31, value=refund).number_format = MONEY
        ws.cell(row=r, column=32, value=b.get('notes') or '')
        ws.cell(row=r, column=33, value=b.get('admin_notes') or '')
        ws.cell(row=r, column=34, value=(b.get('created_at') or '')[:19].replace('T', ' '))

        for c in range(1, len(headers) + 1):
            cell = ws.cell(row=r, column=c)
            cell.border = box
            cell.alignment = Alignment(horizontal='right' if c not in (4, 11, 12, 29) else 'center',
                                       vertical='center', wrap_text=True)
        ws.row_dimensions[r].height = 38
        r += 1

    last = max(r - 1, head_row + 1)

    widths = [12, 18, 14, 7, 28, 12, 10, 12, 16, 34, 12, 9, 16,
              14, 14, 12, 14, 14, 14, 16, 14, 14, 14, 14, 14, 16,
              10, 12, 14, 14, 14, 30, 24, 20]
    for i, w in enumerate(widths, start=1):
        ws.column_dimensions[get_column_letter(i)].width = w

    ws.freeze_panes = f'A{head_row + 1}'
    ws.auto_filter.ref = f'A{head_row}:{get_column_letter(len(headers))}{last}'

    # تلوين الحالة: مكتمل أخضر، ملغي أحمر، جاري أصفر
    status_range = f'M{head_row + 1}:M{last}'
    ws.conditional_formatting.add(status_range, CellIsRule(
        operator='equal', formula=['"تمت الخدمة"'],
        fill=PatternFill('solid', fgColor='D9F2E4'), font=Font(color='116B3A', bold=True)))
    ws.conditional_formatting.add(status_range, CellIsRule(
        operator='equal', formula=['"ملغي"'],
        fill=PatternFill('solid', fgColor='FBE0DE'), font=Font(color='A21C15', bold=True)))
    ws.conditional_formatting.add(status_range, CellIsRule(
        operator='equal', formula=['"الممرض في الطريق"'],
        fill=PatternFill('solid', fgColor='FFF4D6'), font=Font(color='8A5A00', bold=True)))

    pay_range = f'U{head_row + 1}:U{last}'
    ws.conditional_formatting.add(pay_range, CellIsRule(
        operator='equal', formula=['"مدفوع"'],
        fill=PatternFill('solid', fgColor='D9F2E4')))
    ws.conditional_formatting.add(pay_range, CellIsRule(
        operator='equal', formula=['"غير مدفوع"'],
        fill=PatternFill('solid', fgColor='FBE0DE')))

    # قوائم منسدلة للأعمدة القابلة للتعديل
    validations = [
        (f'U{head_row + 1}:U{last + 50}', '"cash,wallet,card,transfer"'),
        (f'V{head_row + 1}:V{last + 50}', '"unpaid,partial,paid,refunded"'),
        (f'AD{head_row + 1}:AD{last + 50}', '"requested,approved,rejected,done"'),
    ]
    for rng, formula in validations:
        dv = DataValidation(type='list', formula1=formula, allow_blank=True)
        ws.add_data_validation(dv)
        dv.add(rng)

    # ---------------- الحسابات المالية ----------------
    fin = wb.create_sheet('الحسابات المالية', 1)
    fin.sheet_view.rightToLeft = True
    title(fin, 1, 'الحسابات المالية — كل الأرقام بتتحسب من صفحة الحجوزات', 3)

    fin['A3'] = 'البند'
    fin['B3'] = 'القيمة'
    fin['C3'] = 'المعادلة'
    style_header(fin, 3, 3)

    B = "'الحجوزات'!"
    fin_rows = [
        ('إجمالي قيمة الحجوزات', f'=SUM({B}Q{head_row + 1}:Q{last})', 'مجموع إجمالي الحجز لكل الصفوف'),
        ('إجمالي المبالغ المحصلة', f'=SUM({B}R{head_row + 1}:R{last})', 'مجموع المدفوع'),
        ('إجمالي المبالغ المتبقية', f'=SUM({B}S{head_row + 1}:S{last})', 'مجموع المتبقي'),
        ('إجمالي مستحقات الممرضين', f'=SUM({B}V{head_row + 1}:V{last})', 'مجموع أجر الممرض'),
        ('إجمالي عمولات ميدكير', f'=SUM({B}X{head_row + 1}:X{last})', 'مجموع قيمة العمولة'),
        ('إجمالي المصروفات', f'=SUM({B}Y{head_row + 1}:Y{last})', 'مصروفات إضافية'),
        ('إجمالي الخصومات', f'=SUM({B}P{head_row + 1}:P{last})', 'مجموع الخصم'),
        ('إجمالي المبالغ المستردة', f'=SUM({B}AE{head_row + 1}:AE{last})', 'مبالغ اتردت للعملاء'),
        ('صافي الأرباح', f'=SUM({B}Z{head_row + 1}:Z{last})', 'صافي ربح ميدكير بعد كل حاجة'),
        ('نسبة التحصيل', f'=IFERROR(B5/B4,0)', 'المحصل ÷ الإجمالي'),
        ('متوسط قيمة الحجز', f'=IFERROR(B4/COUNTA({B}A{head_row + 1}:A{last}),0)', 'إجمالي ÷ عدد الحجوزات'),
        ('إيرادات اليوم', f'=SUMIF({B}AB{head_row + 1}:AB{last},TODAY(),{B}R{head_row + 1}:R{last})', 'المحصل النهاردة'),
        ('إيرادات الشهر', f'=SUMPRODUCT((TEXT({B}AB{head_row + 1}:AB{last},"YYYY-MM")=TEXT(TODAY(),"YYYY-MM"))*{B}R{head_row + 1}:R{last})', 'المحصل الشهر ده'),
        ('إيرادات السنة', f'=SUMPRODUCT((TEXT({B}AB{head_row + 1}:AB{last},"YYYY")=TEXT(TODAY(),"YYYY"))*{B}R{head_row + 1}:R{last})', 'المحصل السنة دي'),
    ]

    for i, (label, formula, note) in enumerate(fin_rows, start=4):
        fin.cell(row=i, column=1, value=label).font = Font(bold=True)
        cell = fin.cell(row=i, column=2, value=formula)
        cell.number_format = PCT if label.startswith('نسبة') else MONEY
        fin.cell(row=i, column=3, value=note).font = Font(color='6B7B88', size=10)
        for c in range(1, 4):
            fin.cell(row=i, column=c).border = box
        fin.row_dimensions[i].height = 24

    fin.column_dimensions['A'].width = 30
    fin.column_dimensions['B'].width = 20
    fin.column_dimensions['C'].width = 44

    # ---------------- حسابات الممرضين ----------------
    nurses = {}
    for b in rows:
        name = (b.get('nurse_name') or '').strip()
        if not name:
            continue
        nurses.setdefault(name, []).append(b)

    ns = wb.create_sheet('حسابات الممرضين', 2)
    ns.sheet_view.rightToLeft = True
    title(ns, 1, 'حسابات الممرضين — المسند والمكتمل والملغي والمستحقات', 11)

    n_headers = ['اسم الممرض', 'عدد الحجوزات المسندة', 'الحجوزات المكتملة', 'الحجوزات الملغاة',
                 'إجمالي قيمة الخدمات المنفذة', 'إجمالي مستحقاته', 'المبالغ المدفوعة له',
                 'المبالغ المتبقية له', 'حالة صرف المستحقات', 'تاريخ آخر عملية دفع']
    for i, head in enumerate(n_headers, start=1):
        ns.cell(row=2, column=i, value=head)
    style_header(ns, 2, len(n_headers))

    row_i = 3
    for name in sorted(nurses.keys()):
        ns.cell(row=row_i, column=1, value=name)
        ns.cell(row=row_i, column=2, value=f'=COUNTIF({B}I{head_row + 1}:I{last},A{row_i})')
        ns.cell(row=row_i, column=3, value=f'=COUNTIFS({B}I{head_row + 1}:I{last},A{row_i},{B}M{head_row + 1}:M{last},"تمت الخدمة")')
        ns.cell(row=row_i, column=4, value=f'=COUNTIFS({B}I{head_row + 1}:I{last},A{row_i},{B}M{head_row + 1}:M{last},"ملغي")')
        ns.cell(row=row_i, column=5, value=f'=SUMIFS({B}Q{head_row + 1}:Q{last},{B}I{head_row + 1}:I{last},A{row_i},{B}M{head_row + 1}:M{last},"تمت الخدمة")').number_format = MONEY
        ns.cell(row=row_i, column=6, value=f'=SUMIF({B}I{head_row + 1}:I{last},A{row_i},{B}V{head_row + 1}:V{last})').number_format = MONEY
        ns.cell(row=row_i, column=7, value=0).number_format = MONEY
        ns.cell(row=row_i, column=8, value=f'=F{row_i}-G{row_i}').number_format = MONEY
        ns.cell(row=row_i, column=9, value=f'=IF(H{row_i}<=0,"مصروف بالكامل","متبقي")')
        ns.cell(row=row_i, column=10, value='')
        for c in range(1, len(n_headers) + 1):
            cell = ns.cell(row=row_i, column=c)
            cell.border = box
            cell.alignment = Alignment(horizontal='right', vertical='center', wrap_text=True)
        ns.row_dimensions[row_i].height = 26
        row_i += 1

    if row_i == 3:
        ns.cell(row=3, column=1, value='مفيش ممرضين مسندين لحجوزات لحد دلوقتي').font = Font(color='6B7B88')

    for i, w in enumerate([22, 18, 16, 16, 24, 20, 18, 18, 18, 18], start=1):
        ns.column_dimensions[get_column_letter(i)].width = w
    ns.freeze_panes = 'A3'
    ns.auto_filter.ref = f'A2:J{max(row_i - 1, 3)}'

    # ---------------- المؤشرات ----------------
    db = wb.create_sheet('المؤشرات', 3)
    db.sheet_view.rightToLeft = True
    title(db, 1, 'لوحة المؤشرات — أرقام تلقائية من صفحة الحجوزات', 8)

    kpis = [
        ('إجمالي الحجوزات', f'=COUNTA({B}A{head_row + 1}:A{last})', '0'),
        ('الحجوزات الجديدة', f'=COUNTIF({B}M{head_row + 1}:M{last},"تم استلام الطلب")', '0'),
        ('الحجوزات قيد التنفيذ', f'=COUNTIF({B}M{head_row + 1}:M{last},"الممرض في الطريق")+COUNTIF({B}M{head_row + 1}:M{last},"تم تأكيد الموعد")', '0'),
        ('الحجوزات المكتملة', f'=COUNTIF({B}M{head_row + 1}:M{last},"تمت الخدمة")', '0'),
        ('الحجوزات الملغاة', f'=COUNTIF({B}M{head_row + 1}:M{last},"ملغي")', '0'),
        ('نسبة إتمام الحجوزات', '=IFERROR(B7/B4,0)', PCT),
        ('نسبة الإلغاء', '=IFERROR(B8/B4,0)', PCT),
        ('نسبة الطلبات العاجلة', f'=IFERROR(COUNTIF({B}F{head_row + 1}:F{last},"طلب عاجل")/B4,0)', PCT),
        ('متوسط قيمة الحجز', '=IFERROR(SUM(\'الحجوزات\'!Q3:Q%d)/B4,0)' % last, MONEY),
        ('إجمالي الإيرادات', f'=SUM({B}R{head_row + 1}:R{last})', MONEY),
        ('صافي الأرباح', f'=SUM({B}Z{head_row + 1}:Z{last})', MONEY),
        ('متوسط تقييم العملاء', f'=IFERROR(AVERAGEIF({B}AA{head_row + 1}:AA{last},">0"),0)', '0.0'),
        ('نسبة تحصيل الأموال', f'=IFERROR(SUM({B}R{head_row + 1}:R{last})/SUM({B}Q{head_row + 1}:Q{last}),0)', PCT),
    ]

    db['A3'] = 'المؤشر'
    db['B3'] = 'القيمة'
    style_header(db, 3, 2)

    for i, (label, formula, fmt) in enumerate(kpis, start=4):
        db.cell(row=i, column=1, value=label).font = Font(bold=True)
        cell = db.cell(row=i, column=2, value=formula)
        cell.number_format = fmt
        for c in (1, 2):
            db.cell(row=i, column=c).border = box
        db.row_dimensions[i].height = 24

    db.column_dimensions['A'].width = 26
    db.column_dimensions['B'].width = 18

    # جدول مساعد: الحجوزات حسب الحالة
    db['D3'] = 'الحالة'
    db['E3'] = 'العدد'
    for c in ('D', 'E'):
        cell = db[f'{c}3']
        cell.font = Font(bold=True, color='FFFFFF')
        cell.fill = PatternFill('solid', fgColor=TEAL)
        cell.alignment = Alignment(horizontal='center')
    statuses = ['تم استلام الطلب', 'تم تأكيد الموعد', 'الممرض في الطريق', 'تمت الخدمة', 'ملغي']
    for i, status in enumerate(statuses, start=4):
        db.cell(row=i, column=4, value=status)
        db.cell(row=i, column=5, value=f'=COUNTIF({B}M{head_row + 1}:M{last},D{i})')

    # جدول مساعد: أكثر الخدمات طلبًا
    services = {}
    for b in rows:
        s = (b.get('service') or '').strip()
        if s:
            services[s] = services.get(s, 0) + 1
    top = sorted(services.items(), key=lambda kv: kv[1], reverse=True)[:8]

    db['D11'] = 'الخدمة'
    db['E11'] = 'عدد الطلبات'
    for c in ('D', 'E'):
        cell = db[f'{c}11']
        cell.font = Font(bold=True, color='FFFFFF')
        cell.fill = PatternFill('solid', fgColor=TEAL)
        cell.alignment = Alignment(horizontal='center')
    for i, (svc, _count) in enumerate(top, start=12):
        db.cell(row=i, column=4, value=svc)
        db.cell(row=i, column=5, value=f'=COUNTIF({B}E{head_row + 1}:E{last},D{i})')

    # جدول مساعد: الإيرادات الشهرية
    months = {}
    for b in rows:
        created = (b.get('created_at') or '')[:7]
        if len(created) == 7:
            months[created] = months.get(created, 0) + num(b.get('paid_amount'))

    db['G3'] = 'الشهر'
    db['H3'] = 'المحصل'
    db['I3'] = 'صافي الربح'
    for c in ('G', 'H', 'I'):
        cell = db[f'{c}3']
        cell.font = Font(bold=True, color='FFFFFF')
        cell.fill = PatternFill('solid', fgColor=NAVY)
        cell.alignment = Alignment(horizontal='center')

    month_keys = sorted(months.keys())
    for i, key in enumerate(month_keys, start=4):
        db.cell(row=i, column=7, value=key)
        db.cell(row=i, column=8, value=f'=SUMPRODUCT((TEXT({B}AH{head_row + 1}:AH{last},"YYYY-MM")=G{i})*{B}R{head_row + 1}:R{last})').number_format = MONEY
        db.cell(row=i, column=9, value=f'=SUMPRODUCT((TEXT({B}AH{head_row + 1}:AH{last},"YYYY-MM")=G{i})*{B}Z{head_row + 1}:Z{last})').number_format = MONEY

    db.column_dimensions['D'].width = 26
    db.column_dimensions['E'].width = 14
    db.column_dimensions['G'].width = 14
    db.column_dimensions['H'].width = 18
    db.column_dimensions['I'].width = 18

    # الرسوم البيانية
    if len(statuses):
        pie = PieChart()
        pie.title = 'توزيع حالات الحجوزات'
        pie.height = 8
        pie.width = 13
        pie.add_data(Reference(db, min_col=5, min_row=3, max_row=3 + len(statuses)), titles_from_data=True)
        pie.set_categories(Reference(db, min_col=4, min_row=4, max_row=3 + len(statuses)))
        db.add_chart(pie, 'K3')

    if top:
        bar = BarChart()
        bar.type = 'bar'
        bar.title = 'أكثر الخدمات طلبًا'
        bar.height = 8
        bar.width = 13
        bar.add_data(Reference(db, min_col=5, min_row=11, max_row=11 + len(top)), titles_from_data=True)
        bar.set_categories(Reference(db, min_col=4, min_row=12, max_row=11 + len(top)))
        db.add_chart(bar, 'K21')

    if month_keys:
        line = LineChart()
        line.title = 'الإيرادات والأرباح الشهرية'
        line.height = 8
        line.width = 13
        line.add_data(Reference(db, min_col=8, max_col=9, min_row=3, max_row=3 + len(month_keys)), titles_from_data=True)
        line.set_categories(Reference(db, min_col=7, min_row=4, max_row=3 + len(month_keys)))
        db.add_chart(line, 'K39')

    # شريط بياني داخل الخلايا لمستحقات الممرضين
    if row_i > 3:
        ns.conditional_formatting.add(f'H3:H{row_i - 1}', DataBarRule(
            start_type='num', start_value=0, end_type='max', color=TEAL))

    # تنسيق عام
    for sheet in wb.worksheets:
        sheet.sheet_properties.tabColor = NAVY

    return wb


class handler(BaseHTTPRequestHandler):
    def do_POST(self):
        try:
            length = int(self.headers.get('content-length') or 0)
            body = json.loads(self.rfile.read(length) or b'{}')
        except Exception:
            self.send_response(400)
            self.end_headers()
            self.wfile.write(b'bad request')
            return

        rows = body.get('bookings') or []
        settings = body.get('settings') or {}

        try:
            wb = build(rows, settings)
            stream = io.BytesIO()
            wb.save(stream)
            payload = stream.getvalue()
        except Exception as exc:  # noqa: BLE001
            self.send_response(500)
            self.send_header('Content-Type', 'application/json; charset=utf-8')
            self.end_headers()
            self.wfile.write(json.dumps({'error': str(exc)}).encode('utf-8'))
            return

        stamp = datetime.now().strftime('%Y-%m-%d')
        self.send_response(200)
        self.send_header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
        self.send_header('Content-Disposition', 'attachment; filename="medcare-bookings-%s.xlsx"' % stamp)
        self.send_header('Content-Length', str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def do_GET(self):
        self.send_response(200)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.end_headers()
        self.wfile.write(json.dumps({'ok': True, 'service': 'medcare-excel'}).encode('utf-8'))

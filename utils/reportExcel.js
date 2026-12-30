import { strToU8, zipSync } from 'fflate';

const columnName = (columnNumber) => {
    let name = '';
    let current = columnNumber;
    while (current > 0) {
        const remainder = (current - 1) % 26;
        name = String.fromCharCode(65 + remainder) + name;
        current = Math.floor((current - 1) / 26);
    }
    return name;
};

const escapeXml = (value) => String(value ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
    <fonts count="5">
        <font><sz val="10"/><color rgb="FF1F2937"/><name val="Arial"/><family val="2"/></font>
        <font><b/><sz val="16"/><color rgb="FFFFFFFF"/><name val="Arial"/><family val="2"/></font>
        <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/><family val="2"/></font>
        <font><b/><sz val="10"/><color rgb="FF163A5F"/><name val="Arial"/><family val="2"/></font>
        <font><i/><sz val="9"/><color rgb="FF64748B"/><name val="Arial"/><family val="2"/></font>
    </fonts>
    <fills count="6">
        <fill><patternFill patternType="none"/></fill>
        <fill><patternFill patternType="gray125"/></fill>
        <fill><patternFill patternType="solid"><fgColor rgb="FF163A5F"/><bgColor indexed="64"/></patternFill></fill>
        <fill><patternFill patternType="solid"><fgColor rgb="FF1E40AF"/><bgColor indexed="64"/></patternFill></fill>
        <fill><patternFill patternType="solid"><fgColor rgb="FFDBEAFE"/><bgColor indexed="64"/></patternFill></fill>
        <fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/><bgColor indexed="64"/></patternFill></fill>
    </fills>
    <borders count="3">
        <border><left/><right/><top/><bottom/><diagonal/></border>
        <border><left style="thin"><color rgb="FFD1D9E2"/></left><right style="thin"><color rgb="FFD1D9E2"/></right><top style="thin"><color rgb="FFD1D9E2"/></top><bottom style="thin"><color rgb="FFD1D9E2"/></bottom><diagonal/></border>
        <border><left/><right/><top/><bottom style="medium"><color rgb="FF163A5F"/></bottom><diagonal/></border>
    </borders>
    <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
    <cellXfs count="11">
        <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
        <xf numFmtId="0" fontId="1" fillId="2" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
        <xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
        <xf numFmtId="0" fontId="0" fillId="5" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1"/></xf>
        <xf numFmtId="0" fontId="3" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1"/></xf>
        <xf numFmtId="0" fontId="2" fillId="2" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
        <xf numFmtId="0" fontId="3" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
        <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1"/></xf>
        <xf numFmtId="0" fontId="0" fillId="5" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1"/></xf>
        <xf numFmtId="0" fontId="3" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1"/></xf>
        <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1"/></xf>
    </cellXfs>
    <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

export const createReportExcelBlob = ({
    employee,
    templateLabel,
    sections,
    reportTitle = 'تقرير بيانات الموظف',
}) => {
    const columnCount = Math.max(7, ...sections.flatMap((section) => section.rows.map((row) => row.length)));
    const rows = [];
    const merges = [];

    const addRow = (values, cellStyles, height) => {
        const rowNumber = rows.length + 1;
        rows.push({
            rowNumber,
            values: Array.from({ length: columnCount }, (_, index) => values[index] ?? ''),
            cellStyles: Array.from({ length: columnCount }, (_, index) => cellStyles[index] ?? 7),
            height,
        });
        return rowNumber;
    };

    const addMerge = (firstRow, firstColumn, lastRow, lastColumn) => {
        merges.push(`${columnName(firstColumn)}${firstRow}:${columnName(lastColumn)}${lastRow}`);
    };

    const fullWidthStyle = Array(columnCount).fill(1);
    const firstRow = addRow(['نظام إدارة الموظفين'], fullWidthStyle, 36);
    const secondRow = addRow([reportTitle], Array(columnCount).fill(2), 28);
    addMerge(firstRow, 1, firstRow, columnCount);
    addMerge(secondRow, 1, secondRow, columnCount);

    if (employee) {
        const employeeRow = addRow(
            ['اسم الموظف', employee.full_name || '---', '', '', 'الرقم الوظيفي', employee.employee_id || '---'],
            [4, 3, 3, 3, 4, 3],
            27
        );
        addMerge(employeeRow, 2, employeeRow, 4);
        addMerge(employeeRow, 6, employeeRow, columnCount);
    }

    const detailsRow = addRow(
        [employee ? 'القالب' : 'نوع التقرير', templateLabel || '---', '', '', 'تاريخ التصدير', new Date().toLocaleDateString('ar-EG')],
        [4, 3, 3, 3, 4, 3],
        27
    );
    addMerge(detailsRow, 2, detailsRow, 4);
    addMerge(detailsRow, 6, detailsRow, columnCount);
    addRow([], Array(columnCount).fill(0), 9);

    sections.forEach((section) => {
        const sectionRow = addRow([section.title], Array(columnCount).fill(5), 27);
        addMerge(sectionRow, 1, sectionRow, columnCount);

        if (section.kind === 'fields') {
            const headerRow = addRow(
                ['البيان', 'القيمة', '', 'البيان', 'القيمة'],
                Array(columnCount).fill(6),
                26
            );
            addMerge(headerRow, 2, headerRow, 3);
            addMerge(headerRow, 5, headerRow, columnCount);

            const fields = section.rows.slice(1);
            for (let index = 0; index < fields.length; index += 2) {
                const first = fields[index] || [];
                const second = fields[index + 1] || [];
                const fieldStyles = Array(columnCount).fill(10);
                fieldStyles[0] = 9;
                fieldStyles[3] = 9;
                const rowNumber = addRow(
                    [first[0], first[1], '', second[0], second[1]],
                    fieldStyles,
                    undefined
                );
                addMerge(rowNumber, 2, rowNumber, 3);
                addMerge(rowNumber, 5, rowNumber, columnCount);
            }
        } else {
            section.rows.forEach((row, rowIndex) => {
                addRow(
                    row,
                    Array(columnCount).fill(rowIndex === 0 ? 6 : rowIndex % 2 === 0 ? 8 : 7),
                    rowIndex === 0 ? 30 : undefined
                );
            });
        }

        addRow([], Array(columnCount).fill(0), 8);
    });

    const rowsXml = rows.map(({ rowNumber, values, cellStyles, height }) => {
        const heightAttributes = height ? ` ht="${height}" customHeight="1"` : '';
        const cells = values.map((value, index) => {
            const reference = `${columnName(index + 1)}${rowNumber}`;
            const style = cellStyles[index];
            const text = escapeXml(value);
            return text
                ? `<c r="${reference}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${text}</t></is></c>`
                : `<c r="${reference}" s="${style}"/>`;
        }).join('');
        return `<row r="${rowNumber}"${heightAttributes}>${cells}</row>`;
    }).join('');

    const columnWidths = Array.from({ length: columnCount }, (_, index) => {
        const width = [22, 24, 18, 22, 24, 18, 18][index] || 18;
        return `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`;
    }).join('');
    const mergeXml = merges.length
        ? `<mergeCells count="${merges.length}">${merges.map((reference) => `<mergeCell ref="${reference}"/>`).join('')}</mergeCells>`
        : '';
    const lastCell = `${columnName(columnCount)}${rows.length}`;
    const worksheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
    <sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
    <dimension ref="A1:${lastCell}"/>
    <sheetViews><sheetView workbookViewId="0" rightToLeft="1" showGridLines="0"><pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A5" sqref="A5"/></sheetView></sheetViews>
    <sheetFormatPr defaultRowHeight="22"/>
    <cols>${columnWidths}</cols>
    <sheetData>${rowsXml}</sheetData>
    ${mergeXml}
    <pageMargins left="0.25" right="0.25" top="0.5" bottom="0.5" header="0.2" footer="0.2"/>
    <pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>
</worksheet>`;

    const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
    <bookViews><workbookView activeTab="0"/></bookViews>
    <sheets><sheet name="${employee ? 'تقرير الموظف' : 'تقرير جماعي'}" sheetId="1" r:id="rId1"/></sheets>
    <calcPr calcId="191029"/>
</workbook>`;
    const files = {
        '[Content_Types].xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
    <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
    <Default Extension="xml" ContentType="application/xml"/>
    <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
    <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
    <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`,
        '_rels/.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
    <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
        'xl/workbook.xml': workbookXml,
        'xl/_rels/workbook.xml.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
    <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
    <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`,
        'xl/worksheets/sheet1.xml': worksheetXml,
        'xl/styles.xml': stylesXml,
    };

    return new Blob(
        [zipSync(Object.fromEntries(Object.entries(files).map(([path, content]) => [path, strToU8(content)])), { level: 6 })],
        { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }
    );
};

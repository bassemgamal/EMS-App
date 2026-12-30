"use client";
import { useEffect, useState } from 'react';
import { apiFetch } from '@/utils/api';
import Button from '@/components/Button';
import styles from './CollectiveReports.module.css';

const REPORTS = [
    { id: 'job', label: 'البيانات الوظيفية', year: false },
    { id: 'movements', label: 'الحالات والحركات', year: true },
    { id: 'grades', label: 'الدرجات الوظيفية', year: false },
    { id: 'qualifications', label: 'المؤهلات والدورات', year: false },
    { id: 'performance', label: 'تقارير الأداء', year: true, half: true },
    { id: 'rewards-penalties', label: 'المكافآت والجزاءات', year: true },
    { id: 'financial-declarations', label: 'إقرارات الذمة المالية', year: false },
    { id: 'leaves', label: 'الإجازات', year: true }
];

const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 16 }, (_, index) => String(CURRENT_YEAR - index));
const HALVES = ['النصف الأول', 'النصف الثاني'];

const formatValue = (value) => {
    if (value === null || value === undefined || value === '') return '---';
    const text = String(value);
    if (/^\d{4}-\d{2}-\d{2}/.test(text)) {
        const [year, month, day] = text.slice(0, 10).split('-').map(Number);
        return new Date(year, month - 1, day).toLocaleDateString('ar-EG');
    }
    return typeof value === 'number' ? new Intl.NumberFormat('ar-EG').format(value) : text;
};

export default function CollectiveReports() {
    const [activeReport, setActiveReport] = useState(REPORTS[0].id);
    const [year, setYear] = useState('');
    const [half, setHalf] = useState('');
    const [report, setReport] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [exportError, setExportError] = useState(null);
    const [exporting, setExporting] = useState('');
    const [reportVisible, setReportVisible] = useState(true);
    const [visibleSections, setVisibleSections] = useState({});
    const selectedReport = REPORTS.find((item) => item.id === activeReport);
    const supportsYearFilter = selectedReport.year;
    const supportsHalfFilter = selectedReport.half;
    const visibilityKey = (key) => `${activeReport}:${key}`;
    const isSectionVisible = (key) => visibleSections[visibilityKey(key)] !== false;
    const visibleCards = report?.cards.filter((card) => isSectionVisible(`card:${card.label}`)) || [];
    const visibleCharts = report?.charts.filter((item) => isSectionVisible(`chart:${item.title}`)) || [];
    const tableVisible = Boolean(report && isSectionVisible('table'));
    const hasVisibleContent = reportVisible && Boolean(visibleCards.length || visibleCharts.length || tableVisible);

    useEffect(() => {
        let cancelled = false;
        const loadReport = async () => {
            setLoading(true);
            setError(null);
            setReport(null);
            try {
                const query = new URLSearchParams();
                if (supportsYearFilter && year) query.set('year', year);
                if (supportsHalfFilter && half) query.set('half', half);
                const suffix = query.toString() ? `?${query.toString()}` : '';
                const response = await apiFetch(`/api/reports/collective/${activeReport}${suffix}`);
                if (!response.ok) {
                    throw new Error('تعذر تحميل بيانات التقرير');
                }
                const data = await response.json();
                if (!cancelled) setReport(data);
            } catch (loadError) {
                if (!cancelled) setError(loadError.message || 'تعذر الاتصال بالخادم');
                console.error('Failed to load collective report:', loadError);
            } finally {
                if (!cancelled) setLoading(false);
            }
        };
        loadReport();
        return () => {
            cancelled = true;
        };
    }, [activeReport, half, supportsHalfFilter, supportsYearFilter, year]);

    const toggleSection = (key, isVisible) => {
        setVisibleSections((current) => ({
            ...current,
            [visibilityKey(key)]: isVisible,
        }));
    };

    const setAllSections = (isVisible) => {
        if (!report) return;
        const updates = {};
        report.cards.forEach((card) => {
            updates[visibilityKey(`card:${card.label}`)] = isVisible;
        });
        report.charts.forEach((item) => {
            updates[visibilityKey(`chart:${item.title}`)] = isVisible;
        });
        updates[visibilityKey('table')] = isVisible;
        setVisibleSections((current) => ({ ...current, ...updates }));
    };

    const getExportSections = () => {
        if (!report || !reportVisible) return [];
        const sections = [];
        if (visibleCards.length) {
            sections.push({
                title: 'المؤشرات',
                rows: [
                    ['المؤشر', 'القيمة'],
                    ...visibleCards.map((card) => [card.label, formatValue(Number(card.value || 0))]),
                ],
            });
        }
        visibleCharts.forEach((item) => {
            sections.push({
                title: item.title,
                rows: [
                    ['التصنيف', 'القيمة'],
                    ...item.items.map((entry) => [entry.label, formatValue(Number(entry.value || 0))]),
                ],
            });
        });
        if (tableVisible) {
            sections.push({
                title: report.table.title,
                rows: [
                    report.table.columns.map((column) => column.label),
                    ...(report.table.rows.length
                        ? report.table.rows.map((row) => report.table.columns.map((column) => formatValue(row[column.key])))
                        : [['لا توجد بيانات مطابقة.']]),
                ],
            });
        }
        return sections;
    };

    const getExportFileName = () => (
        `تقرير-${selectedReport.label}-${new Date().toISOString().slice(0, 10)}`
            .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '-')
    );

    const downloadBlob = (blob, fileName) => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    };

    const handleExportExcel = async () => {
        setExportError(null);
        setExporting('excel');
        try {
            const sections = getExportSections();
            if (!sections.length) throw new Error('No visible report sections to export.');
            const { createReportExcelBlob } = await import('@/utils/reportExcel');
            const reportTitle = `تقرير ${selectedReport.label}`;
            const blob = createReportExcelBlob({
                templateLabel: [
                    supportsYearFilter && year && `السنة ${year}`,
                    supportsHalfFilter && half,
                ].filter(Boolean).join(' - ') || reportTitle,
                sections,
                reportTitle,
            });
            downloadBlob(blob, `${getExportFileName()}.xlsx`);
        } catch (exportFailure) {
            console.error('Failed to export collective report to Excel:', exportFailure);
            setExportError('تعذر تصدير التقرير إلى Excel.');
        } finally {
            setExporting('');
        }
    };

    const handleExportWord = async () => {
        setExportError(null);
        setExporting('word');
        try {
            const sections = getExportSections();
            if (!sections.length) throw new Error('No visible report sections to export.');
            const {
                AlignmentType,
                BorderStyle,
                Document,
                Packer,
                Paragraph,
                Table,
                TableCell,
                TableRow,
                TextRun,
                WidthType,
            } = await import('docx');
            const paragraph = (text, options = {}) => new Paragraph({
                bidirectional: true,
                alignment: AlignmentType.RIGHT,
                spacing: { after: 100 },
                children: [new TextRun({ text, font: 'Arial', rightToLeft: true, ...options })],
            });
            const borders = {
                top: { style: BorderStyle.SINGLE, size: 4, color: 'D1D5DB' },
                bottom: { style: BorderStyle.SINGLE, size: 4, color: 'D1D5DB' },
                left: { style: BorderStyle.SINGLE, size: 4, color: 'D1D5DB' },
                right: { style: BorderStyle.SINGLE, size: 4, color: 'D1D5DB' },
                insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: 'D1D5DB' },
                insideVertical: { style: BorderStyle.SINGLE, size: 4, color: 'D1D5DB' },
            };
            const createTable = (rows) => {
                const columnCount = Math.max(1, ...rows.map((row) => row.length));
                return new Table({
                    width: { size: 100, type: WidthType.PERCENTAGE },
                    columnWidths: Array(columnCount).fill(Math.floor(10000 / columnCount)),
                    visuallyRightToLeft: true,
                    borders,
                    rows: rows.map((row, rowIndex) => new TableRow({
                        tableHeader: rowIndex === 0,
                        cantSplit: true,
                        children: Array.from({ length: columnCount }, (_, columnIndex) => new TableCell({
                            margins: { top: 90, bottom: 90, left: 100, right: 100 },
                            ...(rowIndex === 0 ? { shading: { fill: 'DBEAFE' } } : {}),
                            children: [paragraph(String(row[columnIndex] || ''), {
                                bold: rowIndex === 0,
                                size: 20,
                            })],
                        })),
                    })),
                });
            };
            const reportTitle = `تقرير ${selectedReport.label}`;
            const filterDetails = [
                supportsYearFilter && year && `السنة: ${year}`,
                supportsHalfFilter && half && `الفترة: ${half}`,
                `تاريخ التصدير: ${new Date().toLocaleDateString('ar-EG')}`,
            ].filter(Boolean);
            const children = [
                paragraph('نظام إدارة الموظفين', { bold: true, size: 32, color: '1D4ED8' }),
                paragraph(reportTitle, { bold: true, size: 28, color: '1E3A8A' }),
                paragraph(filterDetails.join('    '), { size: 20 }),
            ];
            sections.forEach((section) => {
                children.push(paragraph(section.title, { bold: true, size: 26, color: '1E3A8A' }));
                children.push(createTable(section.rows));
                children.push(paragraph(''));
            });
            const documentFile = new Document({
                sections: [{
                    properties: {
                        page: {
                            size: { width: 11906, height: 16838 },
                            margin: { top: 720, right: 720, bottom: 720, left: 720 },
                        },
                    },
                    children,
                }],
            });
            const blob = await Packer.toBlob(documentFile);
            downloadBlob(blob, `${getExportFileName()}.docx`);
        } catch (exportFailure) {
            console.error('Failed to export collective report to Word:', exportFailure);
            setExportError('تعذر تصدير التقرير إلى Word.');
        } finally {
            setExporting('');
        }
    };

    return (
        <section className={styles.reportSection} aria-labelledby="collective-report-title">
            <header className={styles.header}>
                <h2 id="collective-report-title">التقارير الجماعية</h2>
                <p>تقارير إحصائية مجمعة لبيانات الموظفين وحركاتهم الوظيفية</p>
            </header>

            <div className={styles.tabs} role="tablist" aria-label="أنواع التقارير الجماعية">
                {REPORTS.map((item) => (
                    <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={activeReport === item.id}
                        aria-controls="collective-report-panel"
                        className={`${styles.tab} ${activeReport === item.id ? styles.activeTab : ''}`}
                        onClick={() => setActiveReport(item.id)}
                    >
                        {item.label}
                    </button>
                ))}
            </div>

            {(selectedReport.year || selectedReport.half) && (
                <div className={styles.filters}>
                    {selectedReport.year && (
                        <label>
                            السنة
                            <select value={year} onChange={(event) => setYear(event.target.value)}>
                                <option value="">كل السنوات</option>
                                {YEARS.map((item) => <option key={item} value={item}>{item}</option>)}
                            </select>
                        </label>
                    )}
                    {selectedReport.half && (
                        <label>
                            نصف السنة
                            <select value={half} onChange={(event) => setHalf(event.target.value)}>
                                <option value="">النصفان</option>
                                {HALVES.map((item) => <option key={item} value={item}>{item}</option>)}
                            </select>
                        </label>
                    )}
                </div>
            )}

            <div className={styles.printButton}>
                <Button variant="secondary" size="sm" disabled={!hasVisibleContent || Boolean(exporting)} onClick={() => window.print()}>
                    طباعة التقرير
                </Button>
                <Button variant="success" size="sm" disabled={!hasVisibleContent || Boolean(exporting)} onClick={handleExportExcel}>
                    📊 تصدير Excel
                </Button>
                <Button variant="accent" size="sm" disabled={!hasVisibleContent || Boolean(exporting)} onClick={handleExportWord}>
                    📝 تصدير Word
                </Button>
                <details className={styles.visibilityControls}>
                    <summary className={styles.visibilitySummary}>⚙️ التحكم في العرض</summary>
                    <div className={styles.visibilityPanel}>
                        <div className={styles.visibilityActions}>
                            <button
                                type="button"
                                disabled={!report}
                                onClick={() => {
                                    setReportVisible(true);
                                    setAllSections(true);
                                }}
                            >
                                إظهار الكل
                            </button>
                            <button type="button" disabled={!report} onClick={() => setAllSections(false)}>
                                إخفاء الأقسام
                            </button>
                        </div>
                        <label className={styles.visibilityOption}>
                            <input
                                type="checkbox"
                                checked={reportVisible}
                                disabled={!report}
                                onChange={(event) => setReportVisible(event.target.checked)}
                            />
                            إظهار التقرير بالكامل
                        </label>
                        {report ? (
                            <>
                                <fieldset className={styles.visibilityGroup}>
                                    <legend>المؤشرات</legend>
                                    {report.cards.map((card) => {
                                        const key = `card:${card.label}`;
                                        return (
                                            <label className={styles.visibilityOption} key={key}>
                                                <input
                                                    type="checkbox"
                                                    checked={isSectionVisible(key)}
                                                    onChange={(event) => toggleSection(key, event.target.checked)}
                                                />
                                                {card.label}
                                            </label>
                                        );
                                    })}
                                </fieldset>
                                <fieldset className={styles.visibilityGroup}>
                                    <legend>الرسوم والتقارير</legend>
                                    {report.charts.map((item) => {
                                        const key = `chart:${item.title}`;
                                        return (
                                            <label className={styles.visibilityOption} key={key}>
                                                <input
                                                    type="checkbox"
                                                    checked={isSectionVisible(key)}
                                                    onChange={(event) => toggleSection(key, event.target.checked)}
                                                />
                                                {item.title}
                                            </label>
                                        );
                                    })}
                                    <label className={styles.visibilityOption}>
                                        <input
                                            type="checkbox"
                                            checked={tableVisible}
                                            onChange={(event) => toggleSection('table', event.target.checked)}
                                        />
                                        {report.table.title}
                                    </label>
                                </fieldset>
                            </>
                        ) : <p className={styles.visibilityHint}>تظهر خيارات التحكم بعد تحميل التقرير.</p>}
                    </div>
                </details>
            </div>
            {exportError && <div className={styles.error} role="alert">{exportError}</div>}

            {loading && <div className={styles.state} role="status">جاري تحميل التقرير...</div>}
            {error && <div className={styles.error} role="alert">{error}</div>}

            {!loading && !error && report && (
                <div className={styles.reportContent} id="collective-report-panel" role="tabpanel" hidden={!reportVisible}>
                    {visibleCards.length > 0 && (
                        <div className={styles.cards}>
                            {visibleCards.map((card) => (
                            <article className={styles.card} key={card.label}>
                                <span className={styles.cardLabel}>{card.label}</span>
                                <strong className={styles.cardValue}>{formatValue(Number(card.value || 0))}</strong>
                            </article>
                            ))}
                        </div>
                    )}

                    {visibleCharts.length > 0 && (
                        <div className={styles.charts}>
                            {visibleCharts.map((item) => {
                            const maximum = Math.max(0, ...item.items.map((entry) => Number(entry.value || 0)));
                            return (
                                <section className={styles.chart} key={item.title}>
                                    <h3>{item.title}</h3>
                                    {item.items.length ? (
                                        <ul className={styles.chartList}>
                                            {item.items.map((entry) => (
                                                <li className={styles.chartItem} key={entry.label}>
                                                    <span className={styles.chartLabel} title={entry.label}>{entry.label}</span>
                                                    <span className={styles.barTrack}>
                                                        <span
                                                            className={styles.bar}
                                                            style={{ width: `${maximum ? Math.max((Number(entry.value || 0) / maximum) * 100, 1) : 0}%` }}
                                                        />
                                                    </span>
                                                    <strong className={styles.chartValue}>{formatValue(Number(entry.value || 0))}</strong>
                                                </li>
                                            ))}
                                        </ul>
                                    ) : <p className={styles.empty}>لا توجد بيانات لهذا التوزيع.</p>}
                                </section>
                            );
                            })}
                        </div>
                    )}

                    {tableVisible && <section className={styles.tableSection}>
                        <h3>{report.table.title}</h3>
                        <div className={styles.tableWrapper}>
                            <table>
                                <thead>
                                    <tr>
                                        {report.table.columns.map((column) => <th key={column.key}>{column.label}</th>)}
                                    </tr>
                                </thead>
                                <tbody>
                                    {report.table.rows.length ? report.table.rows.map((row, index) => (
                                        <tr key={row.period_id || row.employee_id || `${index}-${row.current_grade || row.course_name || row.label || ''}`}>
                                            {report.table.columns.map((column) => <td key={column.key}>{formatValue(row[column.key])}</td>)}
                                        </tr>
                                    )) : (
                                        <tr><td className={styles.empty} colSpan={report.table.columns.length}>لا توجد بيانات مطابقة.</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </section>}
                    {tableVisible && activeReport === 'financial-declarations' && (
                        <p className={styles.note}>
                            يعتمد اكتمال الأوراق على وجود مستند أرشيفي غير محذوف مرتبط بسجل الإقرار المقدم.
                        </p>
                    )}
                    {!visibleCards.length && !visibleCharts.length && !tableVisible && (
                        <p className={styles.empty}>لا توجد عناصر ظاهرة. اختر المؤشرات أو التقارير من «التحكم في العرض».</p>
                    )}
                </div>
            )}
        </section>
    );
}

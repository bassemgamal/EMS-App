"use client";
import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useEmployee } from '@/context/EmployeeContext';
import { apiFetch } from '@/utils/api';
import Card from '@/components/Card';
import cardStyles from '@/components/Card.module.css';
import Button from '@/components/Button';
import ReportTemplateSelector from '@/components/ReportTemplateSelector';
import ReportSectionToggle from '@/components/ReportSectionToggle';
import EmployeeFilter from '@/components/EmployeeFilter';
import styles from './page.module.css';

const TEMPLATE_STORAGE_KEY = 'report_templates';

const DEFAULT_TEMPLATES = {
    activeTemplate: 'comprehensive',
    templates: {
        comprehensive: {
            sections: {
                employee: true,
                job: true,
                appointments: true,
                grade: true,
                gradeHistory: true,
                qualifications: true,
                courses: true,
                performance: true,
                rewards: true,
                penalties: true,
                actions: true,
                leaves: true,
                transfers: true,
                financialDeclarations: true,
                archiveDocuments: true,
            },
        },
        summary: {
            sections: {
                employee: true,
                grade: true,
                job: false,
                appointments: false,
                gradeHistory: false,
                qualifications: false,
                courses: false,
                performance: false,
                rewards: false,
                penalties: false,
                actions: false,
                leaves: false,
                transfers: false,
                financialDeclarations: false,
                archiveDocuments: false,
            },
        },
    },
};

const loadTemplates = () => {
    try {
        const raw = localStorage.getItem(TEMPLATE_STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            return {
                activeTemplate: parsed.activeTemplate || 'comprehensive',
                templates: {
                    comprehensive: parsed.templates?.comprehensive || DEFAULT_TEMPLATES.templates.comprehensive,
                    summary: parsed.templates?.summary || DEFAULT_TEMPLATES.templates.summary,
                },
            };
        }
    } catch (error) {
        console.error('Failed to load report templates:', error);
    }
    return DEFAULT_TEMPLATES;
};

const saveTemplates = (templates) => {
    try {
        localStorage.setItem(TEMPLATE_STORAGE_KEY, JSON.stringify(templates));
    } catch (error) {
        console.error('Failed to save report templates:', error);
    }
};

const formatDateDisplay = (dateStr) => {
    if (!dateStr) return '---';
    const d = new Date(dateStr);
    return isNaN(d) ? '---' : d.toLocaleDateString('ar-EG');
};

const getReportSectionsForExport = () => {
    const report = document.querySelector(`.${styles.individualReport}`);
    const reportCards = Array.from(report?.children || []).filter((element) => (
        element.classList.contains(cardStyles.card)
    ));

    return reportCards.map((card) => {
        const title = card.querySelector('h2')?.textContent?.trim() || 'قسم التقرير';
        const dataItems = Array.from(card.querySelectorAll(`.${styles.dataItem}`));
        const rows = dataItems.length
            ? [
                ['البيان', 'القيمة'],
                ...dataItems.map((item) => [
                    item.querySelector('dt')?.textContent?.trim() || '',
                    item.querySelector('dd')?.textContent?.trim() || '',
                ]),
            ]
            : Array.from(card.querySelectorAll('table tr')).map((row) => (
                Array.from(row.querySelectorAll('th, td')).map((cell) => cell.textContent?.trim() || '')
            ));

        return { title, rows, kind: dataItems.length ? 'fields' : 'table' };
    }).filter((section) => section.rows.length > 0);
};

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

const getReportFileName = (employee) => (
    `تقرير-${employee?.employee_id || 'موظف'}-${employee?.full_name || ''}`
        .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '-')
        .trim()
);

export default function ReportsPage() {
    const { user, hasRole } = useAuth();
    const { activeEmployee, setActiveEmployee } = useEmployee();

    const [activeTab, setActiveTab] = useState('individual');
    const [templates, setTemplates] = useState(DEFAULT_TEMPLATES);

    // Individual report state
    const [masterData, setMasterData] = useState(null);
    const [individualLoading, setIndividualLoading] = useState(false);
    const [individualError, setIndividualError] = useState(null);
    const [exportError, setExportError] = useState(null);

    // Collective / functional status report state
    const [functionalStatusReport, setFunctionalStatusReport] = useState([]);
    const [functionalStatusLoading, setFunctionalStatusLoading] = useState(false);
    const [functionalStatusError, setFunctionalStatusError] = useState(null);
    const [filters, setFilters] = useState({});
    const [expandedCell, setExpandedCell] = useState(null);
    const [cellEmployees, setCellEmployees] = useState([]);
    const [cellEmployeesLoading, setCellEmployeesLoading] = useState(false);

    const canManageCollective = hasRole(['ADMIN', 'MANAGER']);

    // Load templates from localStorage on mount
    useEffect(() => {
        setTemplates(loadTemplates());
    }, []);

    // Save templates to localStorage when they change
    useEffect(() => {
        saveTemplates(templates);
    }, [templates]);

    // Fetch individual report data when activeEmployee changes
    useEffect(() => {
        if (!activeEmployee) {
            setMasterData(null);
            setIndividualError(null);
            return;
        }
        setIndividualLoading(true);
        setIndividualError(null);
        const load = async () => {
            try {
                const res = await apiFetch(`/api/reports/master-data/${activeEmployee.employee_id}`);
                if (res.ok) {
                    const data = await res.json();
                    setMasterData(data);
                } else {
                    setIndividualError('تعذر تحميل بيانات الموظف');
                }
            } catch (error) {
                setIndividualError('تعذر الاتصال بالخادم');
                console.error('Failed to load individual report:', error);
            } finally {
                setIndividualLoading(false);
            }
        };
        load();
    }, [activeEmployee]);

    // Fetch functional status report
    useEffect(() => {
        if (!canManageCollective) return;
        const loadReport = async () => {
            setFunctionalStatusLoading(true);
            setFunctionalStatusError(null);
            try {
                const query = new URLSearchParams();
                if (filters.employment_status) query.append('employment_status', filters.employment_status);
                if (filters.governorate) query.append('governorate', filters.governorate);
                if (filters.to_workplace) query.append('to_workplace', filters.to_workplace);
                const url = `/api/reports/functional-status${query.toString() ? '?' + query.toString() : ''}`;
                const res = await apiFetch(url);
                if (res.ok) {
                    const data = await res.json();
                    setFunctionalStatusReport(Array.isArray(data) ? data : []);
                } else {
                    console.error('Failed to fetch functional status report:', res.status);
                }
            } catch (error) {
                setFunctionalStatusError('تعذر تحميل تقرير الحالة الوظيفية');
                console.error('Failed to fetch functional status report:', error);
            } finally {
                setFunctionalStatusLoading(false);
            }
        };
        loadReport();
    }, [filters, canManageCollective]);

    const handleTemplateChange = (key) => {
        setTemplates((prev) => ({ ...prev, activeTemplate: key }));
    };

    const handleSectionToggle = (templateKey, sections) => {
        setTemplates((prev) => ({
            ...prev,
            templates: {
                ...prev.templates,
                [templateKey]: {
                    ...prev.templates[templateKey],
                    sections,
                },
            },
        }));
    };

    const handleSaveTemplate = (templateKey, newTemplates) => {
        setTemplates((prev) => ({
            ...prev,
            activeTemplate: templateKey,
            templates: newTemplates,
        }));
    };

    const handleExportExcel = async () => {
        setExportError(null);
        try {
            const sections = getReportSectionsForExport();
            if (!sections.length) throw new Error('No report sections are available to export.');

            const { createReportExcelBlob } = await import('@/utils/reportExcel');
            const employee = masterData?.employee || activeEmployee;
            const templateLabel = templates.activeTemplate === 'summary' ? 'المختصر' : 'الشامل';
            const blob = createReportExcelBlob({ employee, templateLabel, sections });
            downloadBlob(
                blob,
                `${getReportFileName(employee)}.xlsx`
            );
        } catch (error) {
            console.error('Failed to export report to Excel:', error);
            setExportError('تعذر تصدير التقرير إلى Excel.');
        }
    };

    const handleExportWord = async () => {
        setExportError(null);
        try {
            const sections = getReportSectionsForExport();
            if (!sections.length) throw new Error('No report sections are available to export.');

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
            const employee = masterData?.employee || activeEmployee;
            const paragraph = (text, options = {}) => new Paragraph({
                bidirectional: true,
                alignment: AlignmentType.RIGHT,
                spacing: { after: 100 },
                children: [
                    new TextRun({
                        text,
                        font: 'Arial',
                        rightToLeft: true,
                        ...options,
                    }),
                ],
            });
            const tableBorders = {
                top: { style: BorderStyle.SINGLE, size: 4, color: 'D1D5DB' },
                bottom: { style: BorderStyle.SINGLE, size: 4, color: 'D1D5DB' },
                left: { style: BorderStyle.SINGLE, size: 4, color: 'D1D5DB' },
                right: { style: BorderStyle.SINGLE, size: 4, color: 'D1D5DB' },
                insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: 'D1D5DB' },
                insideVertical: { style: BorderStyle.SINGLE, size: 4, color: 'D1D5DB' },
            };
            const createWordTable = (rows) => {
                const columnCount = Math.max(1, ...rows.map((row) => row.length));
                return new Table({
                    width: { size: 100, type: WidthType.PERCENTAGE },
                    columnWidths: Array(columnCount).fill(Math.floor(10000 / columnCount)),
                    visuallyRightToLeft: true,
                    borders: tableBorders,
                    rows: rows.map((row, rowIndex) => new TableRow({
                        tableHeader: rowIndex === 0,
                        cantSplit: true,
                        children: Array.from({ length: columnCount }, (_, columnIndex) => (
                            new TableCell({
                                margins: { top: 90, bottom: 90, left: 100, right: 100 },
                                ...(rowIndex === 0 ? { shading: { fill: 'DBEAFE' } } : {}),
                                children: [paragraph(String(row[columnIndex] || ''), {
                                    bold: rowIndex === 0,
                                    size: 20,
                                })],
                            })
                        )),
                    })),
                });
            };
            const children = [
                paragraph('تقرير الموظف الفردي', { bold: true, size: 32, color: '1D4ED8' }),
                paragraph(`اسم الموظف: ${employee?.full_name || '---'}    رقم الموظف: ${employee?.employee_id || '---'}`, { size: 22 }),
            ];

            sections.forEach((section) => {
                children.push(paragraph(section.title, { bold: true, size: 26, color: '1E3A8A' }));
                children.push(createWordTable(section.rows));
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
            downloadBlob(
                blob,
                `${getReportFileName(employee)}.docx`
            );
        } catch (error) {
            console.error('Failed to export report to Word:', error);
            setExportError('تعذر تصدير التقرير إلى Word.');
        }
    };

    const handleFilterChange = (key, value) => {
        setFilters((prev) => ({ ...prev, [key]: value }));
    };

    const activeTemplateConfig = templates.templates[templates.activeTemplate];
    const activeSections = activeTemplateConfig?.sections || {};

    // ---------- Individual Report Rendering ----------
    const renderIndividualReport = () => {
        if (!activeEmployee) {
            return (
                <div className={styles.emptyState}>
                    <p>برجاء اختيار موظف أولاً لعرض تقريره الفردي.</p>
                </div>
            );
        }

        if (individualLoading) {
            return <div className={styles.loading}>جاري تحميل تقرير الموظف...</div>;
        }

        if (individualError) {
            return <div className={styles.error}>{individualError}</div>;
        }

        if (!masterData) {
            return (
                <div className={styles.emptyState}>
                    <p>لا توجد بيانات متاحة لهذا الموظف.</p>
                </div>
            );
        }

        const { employee, details } = masterData;
        const sections = activeSections;

        return (
            <div className={styles.individualReport}>
                <div className={styles.individualHeader}>
                    <h2>تقرير فردي - الموظف المفعل حالياً</h2>
                    <div className={styles.employeeBadge}>
                        <span>{employee.full_name || '---'}</span>
                        <span>#{employee.employee_id}</span>
                    </div>
                </div>

                <div className={styles.templateControls}>
                    <ReportTemplateSelector
                        activeTemplate={templates.activeTemplate}
                        templates={templates.templates}
                        onTemplateChange={handleTemplateChange}
                    />
                    <ReportSectionToggle
                        activeTemplate={templates.activeTemplate}
                        templates={templates.templates}
                        onSectionToggle={handleSectionToggle}
                        onSave={handleSaveTemplate}
                    />
                </div>

                {sections.employee && (
                    <Card title="البيانات الأساسية" className={styles.reportCard}>
                        <div className={styles.dataGrid}>
                            <div className={styles.dataItem}>
                                <dt>الرقم المسلسل</dt>
                                <dd>{employee.serial_number || '---'}</dd>
                            </div>
                            <div className={styles.dataItem}>
                                <dt>الرقم القومي</dt>
                                <dd>{employee.national_id || '---'}</dd>
                            </div>
                            <div className={styles.dataItem}>
                                <dt>تاريخ الميلاد</dt>
                                <dd>{formatDateDisplay(employee.birth_date)}</dd>
                            </div>
                            <div className={styles.dataItem}>
                                <dt>النوع</dt>
                                <dd>{employee.gender || '---'}</dd>
                            </div>
                            <div className={styles.dataItem}>
                                <dt>الديانة</dt>
                                <dd>{employee.religion || '---'}</dd>
                            </div>
                            <div className={styles.dataItem}>
                                <dt>الحالة الاجتماعية</dt>
                                <dd>{employee.marital_status || '---'}</dd>
                            </div>
                            <div className={styles.dataItem}>
                                <dt>رقم الهاتف</dt>
                                <dd>{employee.phone_number || '---'}</dd>
                            </div>
                            <div className={styles.dataItem}>
                                <dt>ملف الحفظ</dt>
                                <dd>{employee.file_reference || '---'}</dd>
                            </div>
                            <div className={styles.dataItem}>
                                <dt>الحالة الوظيفية</dt>
                                <dd>{employee.employment_status || '---'}</dd>
                            </div>
                        </div>
                    </Card>
                )}

                {sections.job && details?.job && (
                    <Card title="بيانات الوظيفة" className={styles.reportCard}>
                        <div className={styles.dataGrid}>
                            <div className={styles.dataItem}>
                                <dt>المجموعة الوظيفية</dt>
                                <dd>{details.job.functional_group || '---'}</dd>
                            </div>
                            <div className={styles.dataItem}>
                                <dt>المجموعة النوعية</dt>
                                <dd>{details.job.sub_functional_group || '---'}</dd>
                            </div>
                            <div className={styles.dataItem}>
                                <dt>المسمى الوظيفي</dt>
                                <dd>{details.job.job_title || '---'}</dd>
                            </div>
                            <div className={styles.dataItem}>
                                <dt>الإدارة</dt>
                                <dd>{details.job.department || '---'}</dd>
                            </div>
                            <div className={styles.dataItem}>
                                <dt>تاريخ التعيين</dt>
                                <dd>{formatDateDisplay(details.job.hiring_date)}</dd>
                            </div>
                            <div className={styles.dataItem}>
                                <dt>نظام العمل</dt>
                                <dd>{details.job.work_system || '---'}</dd>
                            </div>
                        </div>
                    </Card>
                )}

                {sections.grade && details?.grade && (
                    <Card title="الدرجة الوظيفية والاستحقاق" className={styles.reportCard}>
                        <div className={styles.dataGrid}>
                            <div className={styles.dataItem}>
                                <dt>الدرجة الحالية</dt>
                                <dd>{details.grade.current_grade || '---'}</dd>
                            </div>
                            <div className={styles.dataItem}>
                                <dt>الدرجة المعين عليها</dt>
                                <dd>{details.grade.appointed_grade || '---'}</dd>
                            </div>
                            <div className={styles.dataItem}>
                                <dt>تاريخ التعيين</dt>
                                <dd>{formatDateDisplay(details.grade.appointed_grade_date)}</dd>
                            </div>
                            <div className={styles.dataItem}>
                                <dt>تاريخ الترقية</dt>
                                <dd>{formatDateDisplay(details.grade.promotion_date)}</dd>
                            </div>
                            <div className={styles.dataItem}>
                                <dt>تاريخ التسوية</dt>
                                <dd>{formatDateDisplay(details.grade.settlement_date)}</dd>
                            </div>
                            <div className={styles.dataItem}>
                                <dt>الدرجة السابقة</dt>
                                <dd>{details.grade.previous_grade || '---'}</dd>
                            </div>
                            <div className={styles.dataItem}>
                                <dt>الدرجة التالية</dt>
                                <dd>{details.grade.next_grade || '---'}</dd>
                            </div>
                            <div className={styles.dataItem}>
                                <dt>تاريخ الاستحقاق المقدر</dt>
                                <dd>{formatDateDisplay(details.grade.estimated_eligibility_date)}</dd>
                            </div>
                            <div className={styles.dataItem}>
                                <dt>حالة الاستحقاق</dt>
                                <dd>{details.grade.status || '---'}</dd>
                            </div>
                        </div>
                    </Card>
                )}

                {sections.appointments && details?.appointments && (
                    <Card title="التعيينات والتأمينات والموقف من التجنيد" className={styles.reportCard}>
                        <div className={styles.dataGrid}>
                            <div className={styles.dataItem}>
                                <dt>تاريخ استلام العمل</dt>
                                <dd>{formatDateDisplay(details.appointments.work_start_date)}</dd>
                            </div>
                            <div className={styles.dataItem}>
                                <dt>تاريخ الالتحاق بالإدارة</dt>
                                <dd>{formatDateDisplay(details.appointments.management_join_date)}</dd>
                            </div>
                            <div className={styles.dataItem}>
                                <dt>رقم البطاقة التأمينية</dt>
                                <dd>{details.appointments.insurance_card_number || '---'}</dd>
                            </div>
                            <div className={styles.dataItem}>
                                <dt>الرقم التأميني</dt>
                                <dd>{details.appointments.insurance_number || '---'}</dd>
                            </div>
                            <div className={styles.dataItem}>
                                <dt>الموقف من التجنيد</dt>
                                <dd>{details.appointments.military_status || '---'}</dd>
                            </div>
                        </div>
                    </Card>
                )}

                {sections.gradeHistory && details?.gradeHistory && details.gradeHistory.length > 0 && (
                    <Card title="سجل الترقيات والتسويات" className={styles.reportCard}>
                        <table className={styles.historyTable}>
                            <thead>
                                <tr>
                                    <th>من الدرجة</th>
                                    <th>إلى الدرجة</th>
                                    <th>تاريخ القرار</th>
                                    <th>رقم القرار</th>
                                    <th>نوع الحركة</th>
                                    <th>ملاحظات</th>
                                </tr>
                            </thead>
                            <tbody>
                                {details.gradeHistory.map((h) => (
                                    <tr key={h.history_id}>
                                        <td>{h.from_grade || '---'}</td>
                                        <td>{h.to_grade || '---'}</td>
                                        <td>{formatDateDisplay(h.decision_date)}</td>
                                        <td>{h.decision_number || '---'}</td>
                                        <td>{h.movement_type || '---'}</td>
                                        <td>{h.notes || '---'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </Card>
                )}

                {sections.qualifications && details?.qualifications && details.qualifications.length > 0 && (
                    <Card title="المؤهلات العلمية" className={styles.reportCard}>
                        <table className={styles.historyTable}>
                            <thead>
                                <tr>
                                    <th>نوع المؤهل</th>
                                    <th>التخصص</th>
                                    <th>السنة</th>
                                    <th>جهة الإصدار</th>
                                    <th>التقدير</th>
                                </tr>
                            </thead>
                            <tbody>
                                {details.qualifications.map((q) => (
                                    <tr key={q.qualification_id}>
                                        <td>{q.qualification_type || '---'}</td>
                                        <td>{q.qualification_specialization || '---'}</td>
                                        <td>{q.qualification_year || '---'}</td>
                                        <td>{q.qualification_issuer || '---'}</td>
                                        <td>{q.qualification_level || '---'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </Card>
                )}

                {sections.courses && details?.courses && details.courses.length > 0 && (
                    <Card title="الدورات التدريبية" className={styles.reportCard}>
                        <table className={styles.historyTable}>
                            <thead>
                                <tr>
                                    <th>اسم الدورة</th>
                                    <th>تاريخ الدورة</th>
                                    <th>المدة</th>
                                    <th>الجهة المنظمة</th>
                                    <th>النتيجة</th>
                                </tr>
                            </thead>
                            <tbody>
                                {details.courses.map((c) => (
                                    <tr key={c.course_id}>
                                        <td>{c.course_name || '---'}</td>
                                        <td>{formatDateDisplay(c.course_date)}</td>
                                        <td>{c.course_duration || '---'}</td>
                                        <td>{c.course_organization || '---'}</td>
                                        <td>{c.course_result || '---'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </Card>
                )}

                {sections.performance && details?.performance && details.performance.length > 0 && (
                    <Card title="تقييمات الأداء" className={styles.reportCard}>
                        <table className={styles.historyTable}>
                            <thead>
                                <tr>
                                    <th>سنة التقييم</th>
                                    <th>فترة التقييم</th>
                                    <th>درجة التقييم</th>
                                    <th>القائم بالتقييم</th>
                                    <th>تاريخ التقييم</th>
                                </tr>
                            </thead>
                            <tbody>
                                {details.performance.map((p) => (
                                    <tr key={p.performance_id}>
                                        <td>{p.evaluation_year || '---'}</td>
                                        <td>{p.evaluation_half || '---'}</td>
                                        <td>{p.score || '---'}</td>
                                        <td>{p.evaluator || '---'}</td>
                                        <td>{formatDateDisplay(p.evaluation_date)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </Card>
                )}

                {sections.rewards && details?.rewards && details.rewards.length > 0 && (
                    <Card title="المكافآت" className={styles.reportCard}>
                        <table className={styles.historyTable}>
                            <thead>
                                <tr>
                                    <th>نوع المكافأة</th>
                                    <th>تاريخ المكافأة</th>
                                    <th>ملاحظات</th>
                                </tr>
                            </thead>
                            <tbody>
                                {details.rewards.map((r) => (
                                    <tr key={r.reward_id}>
                                        <td>{r.reward_type || '---'}</td>
                                        <td>{formatDateDisplay(r.reward_date)}</td>
                                        <td>{r.notes || '---'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </Card>
                )}

                {sections.penalties && details?.penalties && details.penalties.length > 0 && (
                    <Card title="الجزاءات" className={styles.reportCard}>
                        <table className={styles.historyTable}>
                            <thead>
                                <tr>
                                    <th>نوع الجزاء</th>
                                    <th>الجزاء</th>
                                    <th>تاريخ الجزاء</th>
                                    <th>السبب</th>
                                </tr>
                            </thead>
                            <tbody>
                                {details.penalties.map((p) => (
                                    <tr key={p.penalty_id}>
                                        <td>{p.penalty_type || '---'}</td>
                                        <td>{p.penalty || '---'}</td>
                                        <td>{formatDateDisplay(p.penalty_date)}</td>
                                        <td>{p.reason || '---'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </Card>
                )}

                {sections.actions && details?.actions && details.actions.length > 0 && (
                    <Card title="الإجراءات الإدارية" className={styles.reportCard}>
                        <table className={styles.historyTable}>
                            <thead>
                                <tr>
                                    <th>نوع الإجراء</th>
                                    <th>تاريخ الإحالة</th>
                                    <th>المدة بالأيام</th>
                                    <th>الجهة</th>
                                    <th>البيان</th>
                                </tr>
                            </thead>
                            <tbody>
                                {details.actions.map((a) => (
                                    <tr key={a.action_id}>
                                        <td>{a.action_type || '---'}</td>
                                        <td>{formatDateDisplay(a.referral_date)}</td>
                                        <td>{a.duration_days || '---'}</td>
                                        <td>{a.authority || '---'}</td>
                                        <td>{a.description || '---'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </Card>
                )}

                {sections.leaves && details?.leaves && details.leaves.length > 0 && (
                    <Card title="الإجازات" className={styles.reportCard}>
                        <table className={styles.historyTable}>
                            <thead>
                                <tr>
                                    <th>نوع الإجازة</th>
                                    <th>تاريخ البداية</th>
                                    <th>تاريخ النهاية</th>
                                    <th>المدة</th>
                                    <th>ملاحظات</th>
                                </tr>
                            </thead>
                            <tbody>
                                {details.leaves.map((l) => (
                                    <tr key={l.leave_id}>
                                        <td>{l.leave_type || '---'}</td>
                                        <td>{formatDateDisplay(l.start_date)}</td>
                                        <td>{formatDateDisplay(l.end_date)}</td>
                                        <td>{l.duration || '---'}</td>
                                        <td>{l.notes || '---'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </Card>
                )}

                {sections.transfers && details?.transfers && details.transfers.length > 0 && (
                    <Card title="النقل والإعارة والندب" className={styles.reportCard}>
                        <table className={styles.historyTable}>
                            <thead>
                                <tr>
                                    <th>نوع الحركة</th>
                                    <th>تاريخ الحركة</th>
                                    <th>من جهة العمل</th>
                                    <th>إلى جهة العمل</th>
                                    <th>رقم القرار</th>
                                </tr>
                            </thead>
                            <tbody>
                                {details.transfers.map((t) => (
                                    <tr key={t.transfer_id}>
                                        <td>{t.transfer_type || '---'}</td>
                                        <td>{formatDateDisplay(t.transfer_date)}</td>
                                        <td>{t.from_workplace || '---'}</td>
                                        <td>{t.to_workplace || '---'}</td>
                                        <td>{t.decision_number || '---'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </Card>
                )}

                {sections.financialDeclarations && details?.financialDeclarations && details.financialDeclarations.length > 0 && (
                    <Card title="إقرارات الذمة المالية" className={styles.reportCard}>
                        <table className={styles.historyTable}>
                            <thead>
                                <tr>
                                    <th>سنة الإقرار</th>
                                    <th>رقم الإقرار</th>
                                    <th>تاريخ الإقرار</th>
                                    <th>حالة الإقرار</th>
                                </tr>
                            </thead>
                            <tbody>
                                {details.financialDeclarations.map((d) => (
                                    <tr key={d.declaration_id}>
                                        <td>{d.declaration_year || '---'}</td>
                                        <td>{d.declaration_number || '---'}</td>
                                        <td>{formatDateDisplay(d.declaration_date)}</td>
                                        <td>{d.declaration_status || '---'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </Card>
                )}

                {sections.archiveDocuments && details?.archiveDocuments && details.archiveDocuments.length > 0 && (
                    <Card title="المستندات المؤرشفة" className={styles.reportCard}>
                        <table className={styles.historyTable}>
                            <thead>
                                <tr>
                                    <th>تصنيف المستند</th>
                                    <th>رقم الأرشفة</th>
                                    <th>تاريخ المستند</th>
                                    <th>الحالة</th>
                                </tr>
                            </thead>
                            <tbody>
                                {details.archiveDocuments.map((d) => (
                                    <tr key={d.document_id}>
                                        <td>{d.category_code || '---'}</td>
                                        <td>{d.archive_number || '---'}</td>
                                        <td>{formatDateDisplay(d.document_date)}</td>
                                        <td>{d.status || '---'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </Card>
                )}

                <div className={styles.printActions}>
                    <Button variant="primary" size="md" onClick={() => window.print()}>
                        📄 طباعة التقرير الفردي
                    </Button>
                    <Button variant="success" size="md" onClick={handleExportExcel}>
                        📊 تصدير Excel
                    </Button>
                    <Button variant="secondary" size="md" onClick={handleExportWord}>
                        📝 تصدير Word
                    </Button>
                </div>
                {exportError && <p className={styles.exportError} role="alert">{exportError}</p>}
            </div>
        );
    };

    // ---------- Functional Status Report Rendering ----------
    const renderFunctionalStatusReport = () => {
        // Transform flat data into matrix
        const statuses = [...new Set(functionalStatusReport.map((r) => r.employment_status).filter(Boolean))];
        const governorates = [...new Set(functionalStatusReport.map((r) => r.governorate).filter(Boolean))];

        const totalEmployees = functionalStatusReport.reduce((sum, r) => sum + Number(r.employee_count || 0), 0);

        const statusCounts = {};
        functionalStatusReport.forEach((r) => {
            const key = r.employment_status || 'غير محدد';
            statusCounts[key] = (statusCounts[key] || 0) + Number(r.employee_count || 0);
        });

        // Get cell data for expanded view
        const getCellKey = (status, gov) => `${status}|${gov}`;
        const isCellExpanded = expandedCell && getCellKey(expandedCell.status, expandedCell.governorate) === expandedCell.key;

        const fetchCellEmployees = async (status, gov) => {
            setExpandedCell({ status, governorate: gov, key: getCellKey(status, gov) });
            setCellEmployeesLoading(true);
            try {
                const query = new URLSearchParams();
                if (status) query.append('employment_status', status);
                if (gov) query.append('governorate', gov);
                const url = `/api/reports/employees${query.toString() ? '?' + query.toString() : ''}`;
                const res = await apiFetch(url);
                if (res.ok) {
                    const data = await res.json();
                    setCellEmployees(Array.isArray(data) ? data : []);
                } else {
                    setCellEmployees([]);
                }
            } catch (error) {
                setCellEmployees([]);
                console.error('Failed to fetch cell employees:', error);
            } finally {
                setCellEmployeesLoading(false);
            }
        };

        if (functionalStatusLoading) {
            return <div className={styles.loading}>جاري تحميل تقرير الحالة الوظيفية...</div>;
        }

        if (functionalStatusError) {
            return <div className={styles.error}>{functionalStatusError}</div>;
        }

        return (
            <div className={styles.functionalStatusReport}>
                <div className={styles.functionalStatusHeader}>
                    <h2>تقرير الحالة الوظيفية - توزيع الموظفين</h2>
                    <p>حالات الموظفين الوظيفية مع التوزيع الجغرافي وفق المحافظات والجهات</p>
                </div>

                <div className={styles.controlsRow}>
                    <EmployeeFilter onFilterChange={handleFilterChange} />
                    <Button
                        variant="secondary"
                        size="md"
                        onClick={() => window.print()}
                        disabled={!canManageCollective}
                    >
                        📄 طباعة تقرير الحالة الوظيفية
                    </Button>
                </div>

                {/* Statistical Cards */}
                <div className={styles.statsGrid}>
                    <Card title="إجمالي الموظفين" className={styles.statCard}>
                        <div className={styles.statValue}>{totalEmployees}</div>
                        <div className={styles.statLabel}>موظف مسجل</div>
                    </Card>
                    {Object.entries(statusCounts).map(([status, count]) => (
                        <Card key={status} title={status} className={styles.statCard}>
                            <div className={styles.statValue}>{count}</div>
                            <div className={styles.statLabel}>موظف</div>
                        </Card>
                    ))}
                </div>

                {/* Matrix Table: Status × Governorate */}
                <div className={styles.matrixSection}>
                    <h3 className={styles.sectionTitle}>توزيع الحالات الوظيفية حسب المحافظة</h3>
                    <div className={styles.matrixWrapper}>
                        <table className={styles.matrixTable}>
                            <thead>
                                <tr>
                                    <th>الحالة الوظيفية</th>
                                    {governorates.map((gov) => (
                                        <th key={gov}>{gov}</th>
                                    ))}
                                    <th>الإجمالي</th>
                                </tr>
                            </thead>
                            <tbody>
                                {statuses.length > 0 ? (
                                    statuses.map((status) => {
                                        const rowCells = governorates.map((gov) => {
                                            const row = functionalStatusReport.find(
                                                (r) => r.employment_status === status && r.governorate === gov
                                            );
                                            const count = row ? Number(row.employee_count) : 0;
                                            return (
                                                <td
                                                    key={gov}
                                                    className={styles.matrixCell}
                                                    onClick={() => fetchCellEmployees(status, gov)}
                                                >
                                                    {count}
                                                </td>
                                            );
                                        });
                                        const rowTotal = functionalStatusReport
                                            .filter((r) => r.employment_status === status)
                                            .reduce((sum, r) => sum + Number(r.employee_count || 0), 0);
                                        return (
                                            <tr key={status}>
                                                <td className={styles.matrixStatusCell}>{status}</td>
                                                {rowCells}
                                                <td className={styles.matrixTotalCell}>{rowTotal}</td>
                                            </tr>
                                        );
                                    })
                                ) : (
                                    <tr>
                                        <td colSpan={governorates.length + 2} className={styles.emptyCell}>
                                            لا توجد بيانات للحالة الوظيفية مع المعايير المحددة.
                                        </td>
                                    </tr>
                                )}
                                <tr>
                                    <td className={styles.matrixStatusCell}>الإجمالي</td>
                                    {governorates.map((gov) => {
                                        const colTotal = functionalStatusReport
                                            .filter((r) => r.governorate === gov)
                                            .reduce((sum, r) => sum + Number(r.employee_count || 0), 0);
                                        return <td key={gov} className={styles.matrixTotalCell}>{colTotal}</td>;
                                    })}
                                    <td className={styles.matrixTotalCell}>{totalEmployees}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Expanded Cell Employees */}
                {isCellExpanded && (
                    <div className={styles.cellEmployeesSection}>
                        <div className={styles.cellEmployeesHeader}>
                            <h3>الموظفون: {expandedCell.status} - {expandedCell.governorate}</h3>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setExpandedCell(null)}
                            >
                                إغلاق
                            </Button>
                        </div>
                        {cellEmployeesLoading ? (
                            <div className={styles.loading}>جاري تحميل الموظفين...</div>
                        ) : (
                            <div className={styles.employeesTableWrapper}>
                                <table className={styles.employeesTable}>
                                    <thead>
                                        <tr>
                                            <th>رقم الموظف</th>
                                            <th>الاسم بالكامل</th>
                                            <th>الرقم القومي</th>
                                            <th>المحافظة</th>
                                            <th>الجهة</th>
                                            <th>رقم الهاتف</th>
                                            <th>رقم الملف</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {cellEmployees.length > 0 ? (
                                            cellEmployees.map((emp) => (
                                                <tr key={emp.employee_id}>
                                                    <td>{emp.employee_id}</td>
                                                    <td>{emp.full_name || '---'}</td>
                                                    <td>{emp.national_id || '---'}</td>
                                                    <td>{emp.address || '---'}</td>
                                                    <td>{emp.functional_group || '---'}</td>
                                                    <td>{emp.phone_number || '---'}</td>
                                                    <td>{emp.file_reference || '---'}</td>
                                                </tr>
                                            ))
                                        ) : (
                                            <tr>
                                                <td colSpan="7" className={styles.emptyCell}>
                                                    لا توجد موظفين في هذه المجموعة.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                )}
            </div>
        );
    };

    const isLoading = individualLoading || functionalStatusLoading;

    if (isLoading && !masterData) {
        return <div className={styles.loading}>جاري تحميل التقارير...</div>;
    }

    return (
        <div className={styles.container}>
            {/* Watermark only in print */}
            <div className={styles.watermark}>نظام الموظفين - تقرير رسمي</div>

            {/* Formal Print Header (Visible only in print) */}
            <div className={styles.printHeader}>
                <div className={styles.printHeaderRight}>
                    <div className={styles.printLogo}>🏢</div>
                    <div>
                        <h2>المنظومة المتكاملة لإدارة الموظفين</h2>
                        <p>إدارة الموارد البشرية والشؤون الإدارية</p>
                    </div>
                </div>
                <div className={styles.printHeaderLeft}>
                    <div>تاريخ التقرير: {new Date().toLocaleDateString('ar-EG')}</div>
                    <div>رقم المستند: REPT-{Math.floor(Math.random() * 10000)}</div>
                </div>
            </div>

            <header className={styles.header}>
                <div>
                    <h1>التقارير والإحصائيات</h1>
                    <p>إدارة وعرض تقارير الموظفين الفردية والجماعية</p>
                </div>
                <div className={styles.tabSelector}>
                    <Button
                        variant={activeTab === 'individual' ? 'primary' : 'outline'}
                        size="md"
                        onClick={() => setActiveTab('individual')}
                        className={styles.tabBtn}
                    >
                        👤  بيان حالة وظيفية مخصص
                    </Button>
                    <Button
                        variant={activeTab === 'collective' ? 'primary' : 'outline'}
                        size="md"
                        onClick={() => setActiveTab('collective')}
                        disabled={!canManageCollective}
                        className={styles.tabBtn}
                    >
                        🏢 التقارير الجماعية
                    </Button>
                </div>
            </header>

            {!canManageCollective && activeTab === 'collective' && (
                <div className={styles.accessDenied}>
                    <p>هذا القسم مخصص لمديري النظام والمديرين فقط.</p>
                </div>
            )}

            {activeTab === 'individual' && renderIndividualReport()}

            {activeTab === 'collective' && canManageCollective && renderFunctionalStatusReport()}

            {/* Formal Print Footer (Visible only in print) */}
            <div className={styles.printFooter}>
                <div className={styles.signatureBox}>
                    <p>يعتمد مدير الموارد البشرية</p>
                    <div className={styles.signatureLine}>.......................................</div>
                </div>
                <div className={styles.signatureBox}>
                    <p>تحريراً في: {new Date().toLocaleDateString('ar-EG')}</p>
                    <p>ختم الجهة</p>
                    <div className={styles.sealCircle}></div>
                </div>
            </div>

            <div className={styles.pageNumber}></div>
        </div>
    );
}

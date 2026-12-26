"use client";
import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useEmployee } from '@/context/EmployeeContext';
import { apiFetch } from '@/utils/api';
import Card from '@/components/Card';
import Button from '@/components/Button';
import ReportTemplateSelector from '@/components/ReportTemplateSelector';
import ReportSectionToggle from '@/components/ReportSectionToggle';
import EmployeeFilter from '@/components/EmployeeFilter';
import ExcelExportButton from '@/components/ExcelExportButton';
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

export default function ReportsPage() {
    const { user, hasRole } = useAuth();
    const { activeEmployee, setActiveEmployee } = useEmployee();

    const [activeTab, setActiveTab] = useState('individual');
    const [templates, setTemplates] = useState(DEFAULT_TEMPLATES);

    // Individual report state
    const [masterData, setMasterData] = useState(null);
    const [individualLoading, setIndividualLoading] = useState(false);
    const [individualError, setIndividualError] = useState(null);

    // Collective report state
    const [summary, setSummary] = useState(null);
    const [employees, setEmployees] = useState([]);
    const [collectiveLoading, setCollectiveLoading] = useState(false);
    const [filters, setFilters] = useState({});
    const [showEligibles, setShowEligibles] = useState(false);
    const [eligibles, setEligibles] = useState([]);
    const [needsReview, setNeedsReview] = useState([]);
    const [eligiblesLoading, setEligiblesLoading] = useState(false);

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

    // Fetch collective summary
    useEffect(() => {
        const loadSummary = async () => {
            setCollectiveLoading(true);
            try {
                const res = await apiFetch('http://localhost:5001/api/reports/summary');
                if (res.ok) {
                    const data = await res.json();
                    setSummary(data);
                } else {
                    console.error('Failed to fetch reports summary:', res.status);
                }
            } catch (error) {
                console.error('Failed to fetch reports summary:', error);
            } finally {
                setCollectiveLoading(false);
            }
        };
        loadSummary();
    }, []);

    // Fetch filtered employees
    useEffect(() => {
        if (!canManageCollective) return;
        const loadEmployees = async () => {
            setCollectiveLoading(true);
            try {
                const query = new URLSearchParams();
                if (filters.functional_group) query.append('functional_group', filters.functional_group);
                if (filters.employment_status) query.append('employment_status', filters.employment_status);
                const url = `/api/reports/employees${query.toString() ? '?' + query.toString() : ''}`;
                const res = await apiFetch(url);
                if (res.ok) {
                    const data = await res.json();
                    setEmployees(Array.isArray(data) ? data : []);
                } else {
                    console.error('Failed to fetch employees:', res.status);
                }
            } catch (error) {
                console.error('Failed to fetch employees:', error);
            } finally {
                setCollectiveLoading(false);
            }
        };
        loadEmployees();
    }, [filters, canManageCollective]);

    // Fetch upcoming eligibles
    useEffect(() => {
        if (!showEligibles || !canManageCollective) return;
        const loadEligibles = async () => {
            setEligiblesLoading(true);
            try {
                const res = await apiFetch('/api/reports/upcoming-eligibles');
                if (res.ok) {
                    const data = await res.json();
                    setEligibles(Array.isArray(data.eligible) ? data.eligible : []);
                    setNeedsReview(Array.isArray(data.needsReview) ? data.needsReview : []);
                } else {
                    console.error('Failed to fetch upcoming eligibles:', res.status);
                }
            } catch (error) {
                console.error('Failed to fetch upcoming eligibles:', error);
            } finally {
                setEligiblesLoading(false);
            }
        };
        loadEligibles();
    }, [showEligibles, canManageCollective]);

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
        setTemplates(newTemplates);
    };

    const handleFilterChange = (key, value) => {
        setFilters((prev) => ({ ...prev, [key]: value }));
    };

    const totalEmployees = summary?.stats?.totalEmployees ? Number(summary.stats.totalEmployees) : 0;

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
                </div>
            </div>
        );
    };

    // ---------- Collective Report Rendering ----------
    const renderCollectiveReport = () => {
        return (
            <div className={styles.collectiveReport}>
                <div className={styles.collectiveHeader}>
                    <h2>التقارير الجماعية - جميع الموظفين</h2>
                    <p>إحصائيات وتوزيعات القوة البشرية على مستوى المؤسسة</p>
                </div>

                {summary && (
                    <div className={styles.statsGrid}>
                        <Card title="إجمالي الموظفين" className={styles.statCard}>
                            <div className={styles.statValue}>{summary.stats.totalEmployees}</div>
                            <div className={styles.statLabel}>موظف مسجل</div>
                        </Card>
                        <Card title="إجازات سارية اليوم" className={styles.statCard}>
                            <div className={styles.statValue}>{summary.stats.activeLeaves}</div>
                            <div className={styles.statLabel}>أفراد في إجازة</div>
                        </Card>
                        <Card title="المتميزون (90%+)" className={styles.statCard}>
                            <div className={styles.statValue}>{summary.stats.highPerformers}</div>
                            <div className={styles.statLabel}>تقييم ممتاز هذا العام</div>
                        </Card>
                    </div>
                )}

                <div className={styles.controlsRow}>
                    <EmployeeFilter onFilterChange={handleFilterChange} />
                    <ExcelExportButton
                        employees={employees}
                        filters={filters}
                        disabled={!canManageCollective || collectiveLoading}
                    />
                    <Button
                        variant="outline"
                        size="md"
                        onClick={() => setShowEligibles(!showEligibles)}
                        disabled={!canManageCollective}
                    >
                        👥 الموظفون المؤهلون للترقية قريباً
                    </Button>
                    <Button
                        variant="secondary"
                        size="md"
                        onClick={() => window.print()}
                        disabled={!canManageCollective}
                    >
                        📄 طباعة التقرير الجماعي
                    </Button>
                </div>

                {summary && summary.distributions && (
                    <div className={styles.chartsGrid}>
                        <Card title="توزيع النوع" className={styles.chartCard}>
                            <div className={styles.visualList}>
                                {summary.distributions.gender && summary.distributions.gender.length > 0 ? (
                                    summary.distributions.gender.map((item) => (
                                        <div key={item.gender} className={styles.visualItem}>
                                            <div className={styles.label}>{item.gender || 'غير محدد'}</div>
                                            <div className={styles.barContainer}>
                                                <div
                                                    className={styles.bar}
                                                    style={{
                                                        width: `${totalEmployees > 0 ? (item.count / totalEmployees) * 100 : 0}%`,
                                                    }}
                                                ></div>
                                            </div>
                                            <div className={styles.count}>{item.count}</div>
                                        </div>
                                    ))
                                ) : (
                                    <p>لا توجد بيانات</p>
                                )}
                            </div>
                        </Card>

                        <Card title="توزيع المجموعات الوظيفية" className={styles.chartCard}>
                            <div className={styles.visualList}>
                                {summary.distributions.groups && summary.distributions.groups.length > 0 ? (
                                    summary.distributions.groups.map((item) => (
                                        <div key={item.functional_group} className={styles.visualItem}>
                                            <div className={styles.label}>{item.functional_group || 'أخرى'}</div>
                                            <div className={styles.barContainer}>
                                                <div
                                                    className={styles.bar}
                                                    style={{
                                                        width: `${totalEmployees > 0 ? (item.count / totalEmployees) * 100 : 0}%`,
                                                        backgroundColor: '#38bdf8',
                                                    }}
                                                ></div>
                                            </div>
                                            <div className={styles.count}>{item.count}</div>
                                        </div>
                                    ))
                                ) : (
                                    <p>لا توجد بيانات</p>
                                )}
                            </div>
                        </Card>

                        <Card title="توزيع المؤهلات العلمية" className={styles.chartCard}>
                            <div className={styles.qualGrid}>
                                {summary.distributions.qualifications && summary.distributions.qualifications.length > 0 ? (
                                    summary.distributions.qualifications.map((item) => (
                                        <div key={item.qualification_level} className={styles.qualCard}>
                                            <div className={styles.qualName}>
                                                {item.qualification_level || 'غير محدد'}
                                            </div>
                                            <div className={styles.qualCount}>{item.count}</div>
                                        </div>
                                    ))
                                ) : (
                                    <p style={{ textAlign: 'center', width: '100%' }}>لا توجد بيانات</p>
                                )}
                            </div>
                        </Card>
                    </div>
                )}

                <div className={styles.employeesSection}>
                    <h3 className={styles.sectionTitle}>قائمة الموظفين المصفاة</h3>
                    <div className={styles.employeesTableWrapper}>
                        <table className={styles.employeesTable}>
                            <thead>
                                <tr>
                                    <th>رقم الموظف</th>
                                    <th>الاسم بالكامل</th>
                                    <th>الرقم القومي</th>
                                    <th>الحالة الوظيفية</th>
                                    <th>المجموعة الوظيفية</th>
                                    <th>الدرجة الحالية</th>
                                    <th>رقم الهاتف</th>
                                    <th>رقم الملف</th>
                                </tr>
                            </thead>
                            <tbody>
                                {employees.length > 0 ? (
                                    employees.map((emp) => (
                                        <tr key={emp.employee_id}>
                                            <td>{emp.employee_id}</td>
                                            <td>{emp.full_name || '---'}</td>
                                            <td>{emp.national_id || '---'}</td>
                                            <td>{emp.employment_status || '---'}</td>
                                            <td>{emp.functional_group || '---'}</td>
                                            <td>{emp.current_grade || '---'}</td>
                                            <td>{emp.phone_number || '---'}</td>
                                            <td>{emp.file_reference || '---'}</td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan="8" className={styles.emptyCell}>
                                            لا توجد موظفين تتوافق مع معايير التصفية المحددة.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                    {collectiveLoading && <div className={styles.loading}>جاري تحميل قائمة الموظفين...</div>}
                </div>

                {showEligibles && canManageCollective && (
                    <section className={styles.eligiblesWidget}>
                        <div className={styles.eligiblesHeader}>
                            <h3>الموظفون المؤهلون للترقية خلال 3-6 أشهر قادمة</h3>
                            {eligiblesLoading && <span className={styles.eligiblesLoading}>جاري التحميل...</span>}
                        </div>
                        <div className={styles.eligiblesGrid}>
                            <div className={styles.eligiblesPanel}>
                                <h4>مؤهلون للترقية</h4>
                                {eligibles.length > 0 ? (
                                    <table className={styles.eligiblesTable}>
                                        <thead>
                                            <tr>
                                                <th>رقم الموظف</th>
                                                <th>الاسم</th>
                                                <th>المجموعة الوظيفية</th>
                                                <th>الدرجة الحالية</th>
                                                <th>تاريخ الاستحقاق المقدر</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {eligibles.map((item) => (
                                                <tr key={item.employee_id}>
                                                    <td>{item.employee_id}</td>
                                                    <td>{item.full_name}</td>
                                                    <td>{item.functional_group || '---'}</td>
                                                    <td>{item.current_grade || '---'}</td>
                                                    <td>
                                                        {item.estimated_eligibility_date
                                                            ? new Date(item.estimated_eligibility_date).toLocaleDateString('ar-EG')
                                                            : '---'}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                ) : (
                                    <p className={styles.emptyState}>
                                        لا توجد حالات مؤهلة للترقية خلال الفترة القادمة.
                                    </p>
                                )}
                            </div>
                            <div className={styles.eligiblesPanel}>
                                <h4>يتطلب مراجعة</h4>
                                {needsReview.length > 0 ? (
                                    <table className={styles.eligiblesTable}>
                                        <thead>
                                            <tr>
                                                <th>رقم الموظف</th>
                                                <th>الاسم</th>
                                                <th>المجموعة الوظيفية</th>
                                                <th>الدرجة الحالية</th>
                                                <th>السبب</th>
                                                <th>أسباب المراجعة</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {needsReview.map((item) => (
                                                <tr key={item.employee_id}>
                                                    <td>{item.employee_id}</td>
                                                    <td>{item.full_name}</td>
                                                    <td>{item.functional_group || '---'}</td>
                                                    <td>{item.current_grade || '---'}</td>
                                                    <td>{item.reason || '---'}</td>
                                                    <td>
                                                        {item.review_reasons && item.review_reasons.length > 0
                                                            ? item.review_reasons.join(', ')
                                                            : '---'}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                ) : (
                                    <p className={styles.emptyState}>
                                        لا توجد حالات تتطلب مراجعة.
                                    </p>
                                )}
                            </div>
                        </div>
                    </section>
                )}
            </div>
        );
    };

    const isLoading = individualLoading || collectiveLoading || eligiblesLoading;

    if (isLoading && !masterData && !summary) {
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
                        👤 التقارير الفردية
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

            {activeTab === 'collective' && canManageCollective && renderCollectiveReport()}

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

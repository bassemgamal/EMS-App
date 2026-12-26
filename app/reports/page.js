"use client";
import { useState, useEffect } from 'react';
import { apiFetch } from '@/utils/api';
import Card from '@/components/Card';
import Button from '@/components/Button';
import ArchivePanel from '@/components/ArchivePanel';
import styles from './page.module.css';

export default function ReportsPage() {
    const [summary, setSummary] = useState(null);
    const [loading, setLoading] = useState(true);
    const [showOptions, setShowOptions] = useState(false);
    const [visibleSections, setVisibleSections] = useState({
        stats: true,
        gender: true,
        groups: true,
        qualifications: true
    });
    const [landscapeMode, setLandscapeMode] = useState(false);
    const [showEligibles, setShowEligibles] = useState(false);
    const [eligibles, setEligibles] = useState([]);
    const [needsReview, setNeedsReview] = useState([]);
    const [eligiblesLoading, setEligiblesLoading] = useState(false);

    const toggleSection = (section) => {
        setVisibleSections(prev => ({ ...prev, [section]: !prev[section] }));
    };

    const fetchSummary = async () => {
        try {
            const res = await apiFetch('http://localhost:5001/api/reports/summary');
            if (res.ok) {
                const data = await res.json();
                setSummary(data);
            } else {
                console.error('Failed to fetch reports. Status:', res.status);
            }
        } catch (error) {
            console.error('Failed to fetch reports:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchSummary();
    }, []);

    const fetchEligibles = async () => {
        setEligiblesLoading(true);
        try {
            const res = await apiFetch('/api/reports/upcoming-eligibles');
            if (res.ok) {
                const data = await res.json();
                setEligibles(Array.isArray(data.eligible) ? data.eligible : []);
                setNeedsReview(Array.isArray(data.needsReview) ? data.needsReview : []);
            } else {
                console.error('Failed to fetch upcoming eligibles. Status:', res.status);
            }
        } catch (error) {
            console.error('Failed to fetch upcoming eligibles:', error);
        } finally {
            setEligiblesLoading(false);
        }
    };

    useEffect(() => {
        if (showEligibles) {
            fetchEligibles();
        }
    }, [showEligibles]);

    if (loading) return <div className={styles.loading}>جاري تحميل التقارير...</div>;

    // Safety check: if summary or stats are missing, show error or empty state
    if (!summary || !summary.stats) {
        return <div className={styles.container}><p style={{ textAlign: 'center', marginTop: '2rem' }}>لا توجد بيانات متاحة لعرض التقارير حالياً.</p></div>;
    }

    const totalEmployees = Number(summary.stats.totalEmployees) || 0;

    return (
        <div className={`${styles.container} ${landscapeMode ? styles.landscape : ''}`}>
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
                    <p>نظرة عامة على حالة القوة البشرية والبيانات الحالية</p>
                </div>
                <div className={styles.headerActions}>
                    <Button onClick={() => setShowOptions(!showOptions)} variant="outline" size="md">
                        ⚙️ تخصيص التقرير
                    </Button>
                    <Button onClick={() => setShowEligibles(prev => !prev)} variant="outline" size="md">
                        👥 الموظفون المؤهلون للترقية قريباً
                    </Button>
                    <Button onClick={() => window.print()} variant="secondary" size="md">📄 طباعة التقرير</Button>
                </div>
            </header>

            {showOptions && (
                <div className={`${styles.optionsPanel} no-print`}>
                    <h3>تخصيص بيانات التقرير</h3>
                    <div className={styles.optionsGrid}>
                        <label className={styles.optionLabel}>
                            <input type="checkbox" checked={visibleSections.stats} onChange={() => toggleSection('stats')} />
                            الإحصائيات العامة
                        </label>
                        <label className={styles.optionLabel}>
                            <input type="checkbox" checked={visibleSections.gender} onChange={() => toggleSection('gender')} />
                            توزيع النوع
                        </label>
                        <label className={styles.optionLabel}>
                            <input type="checkbox" checked={visibleSections.groups} onChange={() => toggleSection('groups')} />
                            توزيع المجموعات الوظيفية
                        </label>
                        <label className={styles.optionLabel}>
                            <input type="checkbox" checked={visibleSections.qualifications} onChange={() => toggleSection('qualifications')} />
                            توزيع المؤهلات
                        </label>
                        <span className={styles.divider}>|</span>
                        <label className={styles.optionLabel} style={{ fontWeight: 'bold', color: 'var(--primary)' }}>
                            <input type="checkbox" checked={landscapeMode} onChange={() => setLandscapeMode(!landscapeMode)} />
                            وضع الطباعة العرضي (Landscape)
                        </label>
                    </div>
                </div>
            )}

            {visibleSections.stats && (
                <div className={styles.statsGrid}>
                    <Card title="إجمالي الموظفين" icon="👥">
                        <div className={styles.statValue}>{summary.stats.totalEmployees}</div>
                        <div className={styles.statLabel}>موظف مسجل</div>
                    </Card>
                    <Card title="إجازات سارية اليوم" icon="📅">
                        <div className={styles.statValue}>{summary.stats.activeLeaves}</div>
                        <div className={styles.statLabel}>أفراد في إجازة</div>
                    </Card>
                    <Card title="المتميزون (90%+)" icon="⭐">
                        <div className={styles.statValue}>{summary.stats.highPerformers}</div>
                        <div className={styles.statLabel}>تقييم ممتاز هذا العام</div>
                    </Card>
                </div>
            )}

            <div className={styles.chartsGrid}>
                {visibleSections.gender && (
                    <Card title="توزيع النوع">
                        <div className={styles.visualList}>
                            {summary.distributions.gender && summary.distributions.gender.length > 0 ? summary.distributions.gender.map(item => (
                                <div key={item.gender} className={styles.visualItem}>
                                    <div className={styles.label}>{item.gender || 'غير محدد'}</div>
                                    <div className={styles.barContainer}>
                                        <div
                                            className={styles.bar}
                                            style={{ width: `${totalEmployees > 0 ? (item.count / totalEmployees) * 100 : 0}%` }}
                                        ></div>
                                    </div>
                                    <div className={styles.count}>{item.count}</div>
                                </div>
                            )) : <p>لا توجد بيانات</p>}
                        </div>
                    </Card>
                )}

                {visibleSections.groups && (
                    <Card title="توزيع المجموعات الوظيفية">
                        <div className={styles.visualList}>
                            {summary.distributions.groups && summary.distributions.groups.length > 0 ? summary.distributions.groups.map(item => (
                                <div key={item.functional_group} className={styles.visualItem}>
                                    <div className={styles.label}>{item.functional_group || 'أخرى'}</div>
                                    <div className={styles.barContainer}>
                                        <div
                                            className={styles.bar}
                                            style={{
                                                width: `${totalEmployees > 0 ? (item.count / totalEmployees) * 100 : 0}%`,
                                                backgroundColor: '#38bdf8'
                                            }}
                                        ></div>
                                    </div>
                                    <div className={styles.count}>{item.count}</div>
                                </div>
                            )) : <p>لا توجد بيانات</p>}
                        </div>
                    </Card>
                )}
            </div>

            {visibleSections.qualifications && (
                <section className={styles.detailedSection}>
                    <Card title="توزيع المؤهلات العلمية">
                        <div className={styles.qualGrid}>
                            {summary.distributions.qualifications && summary.distributions.qualifications.length > 0 ? summary.distributions.qualifications.map(item => (
                                <div key={item.qualification_level} className={styles.qualCard}>
                                    <div className={styles.qualName}>{item.qualification_level || 'غير محدد'}</div>
                                    <div className={styles.qualCount}>{item.count}</div>
                                </div>
                            )) : <p style={{ textAlign: 'center', width: '100%' }}>لا توجد بيانات</p>}
                        </div>
                    </Card>
                </section>
            )}

            {/* Upcoming promotion-eligibles widget (API-computed only) */}
            {showEligibles && (
                <section className={`${styles.eligiblesWidget} no-print`}>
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
                                                <td>{item.estimated_eligibility_date ? new Date(item.estimated_eligibility_date).toLocaleDateString('ar-EG') : '---'}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            ) : <p className={styles.emptyState}>لا توجد حالات مؤهلة للترقية خلال الفترة القادمة.</p>}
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
                            ) : <p className={styles.emptyState}>لا توجد حالات تتطلب مراجعة.</p>}
                        </div>
                    </div>
                </section>
            )}

            {/* Formal Print Footer (Visible only in print) */}
            <div className={styles.printFooter}>
                <div className={styles.signatureBox}>
                    <p>يعتمد مديـر الموارد البشريـة</p>
                    <div className={styles.signatureLine}>.......................................</div>
                </div>
                <div className={styles.signatureBox}>
                    <p>تحريراً في: {new Date().toLocaleDateString('ar-EG')}</p>
                    <p>ختم الجهة</p>
                    <div className={styles.sealCircle}></div>
                </div>
            </div>

            <div className={styles.pageNumber}></div>

            <ArchivePanel open sourceModule="reports" loadOnMount={false} />
        </div>
    );
}

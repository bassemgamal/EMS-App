"use client";
import styles from './MasterFile.module.css';

const FIELD_LABELS = {
    employee_id: 'رقم الموظف',
    serial_number: 'الرقم المسلسل',
    full_name: 'الاسم بالكامل',
    file_reference: 'رقم الملف',
    address: 'العنوان',
    birth_date: 'تاريخ الميلاد',
    gender: 'النوع',
    religion: 'الديانة',
    marital_status: 'الحالة الاجتماعية',
    phone_number: 'رقم الهاتف',
    employment_status: 'الحالة الوظيفية',
    national_id: 'الرقم القومي',
    created_at: 'تاريخ التسجيل',
    updated_at: 'تاريخ آخر تحديث',
    job_detail_id: 'رقم سجل الوظيفة',
    assigned_work: 'العمل المكلف به',
    functional_group: 'المجموعة الوظيفية',
    sub_functional_group: 'المجموعة النوعية',
    job_title: 'المسمى الوظيفي',
    department: 'الإدارة',
    hiring_date: 'تاريخ التعيين',
    work_system: 'نظام العمل',
    work_system_start_date: 'بداية نظام العمل',
    work_system_end_date: 'نهاية نظام العمل',
    work_system_original: 'نظام العمل الأصلي',
    appointment_id: 'رقم سجل التعيين',
    appointment_decision: 'قرار التعيين',
    appointment_decision_date: 'تاريخ قرار التعيين',
    work_start_date: 'تاريخ استلام العمل',
    management_join_date: 'تاريخ الالتحاق بالإدارة',
    insurance_card_number: 'رقم البطاقة التأمينية',
    insurance_number: 'الرقم التأميني',
    military_status: 'الموقف من التجنيد',
    military_from_year: 'سنة بدء الخدمة العسكرية',
    military_to_year: 'سنة انتهاء الخدمة العسكرية',
    military_certificate_evaluation: 'تقييم الشهادة العسكرية',
    military_deferred_to_year: 'سنة التأجيل',
    military_exemption_reason: 'سبب الإعفاء',
    grade_id: 'رقم سجل الدرجة',
    current_grade: 'الدرجة الحالية',
    appointed_grade: 'الدرجة عند التعيين',
    appointed_grade_date: 'تاريخ الدرجة عند التعيين',
    third_grade_date: 'تاريخ الدرجة الثالثة',
    settlement_date: 'تاريخ التسوية',
    previous_grade: 'الدرجة السابقة',
    previous_previous_grade: 'الدرجة الأسبق',
    initial_promotion_date: 'تاريخ أول ترقية',
    promotion_date: 'تاريخ الترقية',
    movement_type: 'نوع الحركة',
    decision_number: 'رقم القرار',
    decision_date: 'تاريخ القرار',
    next_grade: 'الدرجة التالية',
    estimated_eligibility_date: 'تاريخ استحقاق الترقية المتوقع',
    time_in_grade_days: 'مدة البقاء في الدرجة بالأيام',
    required_duration_days: 'المدة المطلوبة للترقية بالأيام',
    history_id: 'رقم سجل الحركة',
    from_grade: 'من درجة',
    to_grade: 'إلى درجة',
    period_id: 'رقم سجل نظام العمل',
    start_date: 'تاريخ البداية',
    end_date: 'تاريخ النهاية',
    status: 'الحالة',
    course_id: 'رقم سجل الدورة',
    course_name: 'اسم الدورة',
    course_date: 'تاريخ الدورة',
    course_duration: 'مدة الدورة',
    course_organization: 'الجهة المنظمة',
    course_result: 'نتيجة الدورة',
    qualification_id: 'رقم سجل المؤهل',
    qualification_type: 'نوع المؤهل',
    qualification_specialization: 'التخصص',
    qualification_year: 'سنة الحصول على المؤهل',
    qualification_issuer: 'جهة إصدار المؤهل',
    qualification_level: 'التقدير',
    performance_id: 'رقم سجل التقييم',
    evaluation_date: 'تاريخ التقييم',
    evaluation_year: 'سنة التقييم',
    evaluation_half: 'فترة التقييم',
    score: 'درجة التقييم',
    evaluator: 'القائم بالتقييم',
    action_id: 'رقم سجل الإجراء',
    action_type: 'نوع الإجراء',
    referral_date: 'تاريخ الإحالة',
    duration_days: 'المدة بالأيام',
    action_number: 'رقم الإجراء',
    authority: 'الجهة',
    description: 'البيان',
    reward_id: 'رقم سجل المكافأة',
    reward_type: 'نوع المكافأة',
    reward_date: 'تاريخ المكافأة',
    penalty_id: 'رقم سجل الجزاء',
    penalty_number: 'رقم الجزاء',
    penalty_type: 'نوع الجزاء',
    penalty: 'الجزاء',
    reason: 'السبب',
    penalty_date: 'تاريخ الجزاء',
    leave_id: 'رقم سجل الإجازة',
    leave_type: 'نوع الإجازة',
    duration: 'المدة',
    remaining_days: 'الأيام المتبقية',
    regular_annual: 'الرصيد السنوي للاجازة الاعتيادية',
    emergency_annual: 'الرصيد السنوي للاجازة العارضة',
    regular_balance: 'الرصيد المتبقي من الإجازة الاعتيادية',
    emergency_balance: 'الرصيد المتبقي من الإجازة العارضة',
    balance_year_start: 'بداية سنة الرصيد',
    balance_year_end: 'نهاية سنة الرصيد',
    balance_id: 'رقم سجل الرصيد',
    transfer_id: 'رقم سجل الحركة الوظيفية',
    transfer_type: 'نوع الحركة الوظيفية',
    transfer_date: 'تاريخ الحركة',
    from_workplace: 'جهة العمل السابقة',
    to_workplace: 'جهة العمل',
    governorate: 'المحافظة',
    region: 'المنطقة',
    decision_execution_date: 'تاريخ تنفيذ القرار',
    delegation_type: 'نوع الندب',
    delegation_duration: 'مدة الندب',
    is_executed: 'تم تنفيذ القرار',
    work_id: 'رقم سجل العمل السابق',
    workplace: 'جهة العمل السابقة',
    reason_for_leaving: 'سبب ترك العمل',
    lawsuit_id: 'رقم سجل الدعوى',
    lawsuit_number: 'رقم الدعوى',
    lawsuit_date: 'تاريخ الدعوى',
    court: 'المحكمة',
    result: 'النتيجة',
    declaration_id: 'رقم سجل الإقرار',
    declaration_year: 'سنة الإقرار',
    declaration_number: 'رقم الإقرار',
    declaration_date: 'تاريخ الإقرار',
    declaration_status: 'حالة الإقرار',
    document_id: 'رقم المستند',
    archive_number: 'رقم الأرشفة',
    category_code: 'تصنيف المستند',
    source_module: 'مصدر المستند',
    source_record_id: 'رقم السجل المرتبط',
    title: 'عنوان المستند',
    document_date: 'تاريخ المستند',
    issuing_authority: 'جهة الإصدار',
    retention_until: 'مدة الحفظ حتى',
    created_by: 'رقم المستخدم الذي أنشأ السجل',
    reviewed_by: 'رقم المستخدم المراجع',
    approved_by: 'رقم المستخدم المعتمد',
    rejected_reason: 'سبب الرفض',
    deleted_from_status: 'الحالة قبل الحذف',
    deleted_at: 'تاريخ الحذف',
    file_count: 'عدد المرفقات',
    file_id: 'رقم المرفق',
    original_filename: 'اسم الملف',
    mime_type: 'نوع الملف',
    file_size: 'حجم الملف بالبايت',
    page_count: 'عدد الصفحات',
    is_preview_available: 'المعاينة متاحة',
    notes: 'ملاحظات'
};

const CATEGORY_LABELS = {
    'identity-card': 'بطاقة الهوية',
    'birth-certificate': 'شهادة الميلاد',
    'military-status': 'الموقف من التجنيد',
    qualification: 'المؤهل العلمي',
    course: 'الدورة التدريبية',
    'financial-declaration': 'إقرار الذمة المالية',
    appointment: 'قرار التعيين',
    'insurance-card': 'البطاقة التأمينية',
    'insurance-number': 'الرقم التأميني',
    'work-system-65': 'قرار عمل بنظام الـ 65%',
    'job-receipt': 'استلام وظيفة',
    transfer: 'النقل',
    secondment: 'الإعارة',
    delegation: 'الندب',
    separation: 'فصل من الخدمة',
    'end-of-service': 'انتهاء الخدمة',
    resignation: 'الاستقالة',
    grade: 'الدرجة الوظيفية',
    performance: 'تقييم الأداء',
    reward: 'المكافأة',
    penalty: 'الجزاء',
    leave: 'الإجازة',
    mission: 'المهمة الرسمية',
    absence: 'الغياب',
    other: 'أخرى'
};

const STATUS_LABELS = {
    draft: 'مسودة',
    'pending-review': 'في انتظار المراجعة',
    approved: 'معتمد',
    rejected: 'مرفوض',
    archived: 'مؤرشف',
    deleted: 'محذوف'
};

const REPORT_GROUPS = [
    {
        title: 'البيانات الأساسية',
        tables: [{ key: 'employee', title: 'بيانات الموظف' }]
    },
    {
        title: 'الوضع الوظيفي الحالي',
        tables: [
            { key: 'job', title: 'بيانات الوظيفة' },
            { key: 'appointments', title: 'التعيين والتأمينات والموقف من التجنيد' },
            { key: 'grade', title: 'الدرجة الوظيفية الحالية والاستحقاق' }
        ]
    },
    {
        title: 'المسار والحركة الوظيفية',
        tables: [
            { key: 'gradeHistory', title: 'سجل الترقيات والتسويات' },
            { key: 'transfers', title: 'النقل والإعارة والندب' },
            { key: 'workSystemPeriods', title: 'فترات نظام العمل' },
            { key: 'previousWork', title: 'الخبرات والأعمال السابقة' }
        ]
    },
    {
        title: 'المؤهلات والتدريب',
        tables: [
            { key: 'qualifications', title: 'المؤهلات العلمية' },
            { key: 'courses', title: 'الدورات التدريبية' }
        ]
    },
    {
        title: 'الأداء والسجلات الإدارية',
        tables: [
            { key: 'performance', title: 'تقييمات الأداء' },
            { key: 'rewards', title: 'المكافآت' },
            { key: 'actions', title: 'الإجراءات الإدارية' },
            { key: 'penalties', title: 'الجزاءات' },
            { key: 'lawsuits', title: 'الدعاوى' }
        ]
    },
    {
        title: 'الإجازات والأرصدة',
        tables: [
            { key: 'leaveBalance', title: 'أرصدة الإجازات' },
            { key: 'leaves', title: 'سجل الإجازات' }
        ]
    },
    {
        title: 'الإقرارات والمستندات',
        tables: [
            { key: 'financialDeclarations', title: 'إقرارات الذمة المالية' },
            { key: 'archiveDocuments', title: 'المستندات المؤرشفة' },
            { key: 'archiveFiles', title: 'ملفات المرفقات المؤرشفة' }
        ]
    }
];

const toRecords = (value) => {
    if (Array.isArray(value)) return value;
    return value ? [value] : [];
};

const formatValue = (field, value) => {
    if (value instanceof Date) {
        return value.toLocaleString('ar-EG');
    }
    if (field === 'category_code') {
        return CATEGORY_LABELS[value] || value;
    }
    if (field === 'status') {
        return STATUS_LABELS[value] || value;
    }
    if (field === 'is_executed' || field === 'is_preview_available') {
        return value === true || value === 1 || value === '1' ? 'نعم' : 'لا';
    }
    if (field.endsWith('_date') && typeof value === 'string') {
        const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value);
        return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('ar-EG');
    }
    if (field.endsWith('_at') && typeof value === 'string') {
        const date = new Date(value);
        return Number.isNaN(date.getTime()) ? value : date.toLocaleString('ar-EG');
    }
    if (typeof value === 'number') {
        return value.toLocaleString('ar-EG');
    }
    return String(value);
};

const getRecordTitle = (record, index) => (
    record.title
    || record.course_name
    || record.action_type
    || record.transfer_type
    || record.leave_type
    || record.reward_type
    || record.penalty_type
    || record.penalty
    || record.declaration_number
    || record.archive_number
    || record.work_system
    || record.lawsuit_number
    || record.to_grade
    || `السجل ${Number(index + 1).toLocaleString('ar-EG')}`
);

const MasterFile = ({ employee, details }) => {
    if (!employee) {
        return <div className={styles.noData}>لم يتم العثور على بيانات الموظف</div>;
    }

    const reportData = { employee, ...(details || {}) };
    const extractedAt = new Date().toLocaleString('ar-EG', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });

    return (
        <article className={styles.masterFile} dir="rtl">
            <header className={styles.header}>
                <div className={styles.orgInfo}>
                    <strong>وزارة الداخلية</strong>
                    <span>قطاع الرعاية الاجتماعية</span>
                    <span>الإدارة العامة لأندية وفنادق الشرطة</span>
                    <span>إدارة الموارد البشرية والموظفين المدنيين</span>
                </div>
                <div className={styles.reportTitle}>
                    <span className={styles.documentType}>سجل الموارد البشرية</span>
                    <h1>بيان الحالة الوظيفية الشامل</h1>
                    <span>مستخرج من بيانات النظام</span>
                </div>
                <div className={styles.documentMeta}>
                    <span>تاريخ الاستخراج</span>
                    <strong>{extractedAt}</strong>
                    <span>رقم الموظف</span>
                    <strong>{employee.employee_id}</strong>
                </div>
            </header>

            <div className={styles.employeeBanner}>
                <span>الموظف</span>
                <strong>{employee.full_name || '---'}</strong>
                <span className={styles.bannerDivider}></span>
                <span>الرقم المسلسل: {employee.serial_number || '---'}</span>
                <span className={styles.bannerDivider}></span>
                <span>الحالة: {employee.employment_status || '---'}</span>
            </div>

            <main>
                {REPORT_GROUPS.map((group, groupIndex) => (
                    <section className={styles.section} key={group.title}>
                        <h2 className={styles.sectionTitle}>
                            <span className={styles.sectionNumber}>{Number(groupIndex + 1).toLocaleString('ar-EG')}</span>
                            {group.title}
                        </h2>
                        {group.tables.map((table) => {
                            const records = toRecords(reportData[table.key]);
                            return (
                                <div className={styles.tableSection} key={table.key}>
                                    <div className={styles.tableHeading}>
                                        <h3>{table.title}</h3>
                                        <span>{Number(records.length).toLocaleString('ar-EG')} سجل</span>
                                    </div>
                                    {records.length > 0 ? (
                                        <div className={styles.records}>
                                            {records.map((record, index) => {
                                                const fields = Object.entries(record).filter(([field, value]) => (
                                                    field !== 'employee_id'
                                                    && value !== null
                                                    && value !== undefined
                                                    && value !== ''
                                                ));
                                                return (
                                                    <article
                                                        className={styles.record}
                                                        key={record.document_id || record.file_id || record.history_id || record.transfer_id || record.leave_id || record.action_id || record.course_id || record.performance_id || record.reward_id || record.penalty_id || record.declaration_id || record.work_id || record.lawsuit_id || record.period_id || record.appointment_id || record.grade_id || record.qualification_id || index}
                                                    >
                                                        <h4 className={styles.recordTitle}>{getRecordTitle(record, index)}</h4>
                                                        {fields.length > 0 ? (
                                                            <dl className={styles.dataGrid}>
                                                                {fields.map(([field, value]) => (
                                                                    <div className={styles.dataItem} key={field}>
                                                                        <dt>{FIELD_LABELS[field] || field.replaceAll('_', ' ')}</dt>
                                                                        <dd>{formatValue(field, value)}</dd>
                                                                    </div>
                                                                ))}
                                                            </dl>
                                                        ) : (
                                                            <p className={styles.emptyRecord}>لا توجد بيانات تفصيلية مسجلة.</p>
                                                        )}
                                                    </article>
                                                );
                                            })}
                                        </div>
                                    ) : (
                                        <p className={styles.empty}>لا توجد سجلات مسجلة.</p>
                                    )}
                                </div>
                            );
                        })}
                    </section>
                ))}
            </main>

            <footer className={styles.footer}>
                <p>يعكس هذا البيان البيانات المسجلة بالنظام وقت الاستخراج، وتخضع مراجعته واعتماده للجهة المختصة.</p>
                <div className={styles.signatures}>
                    <div>
                        <strong>مسؤول السجلات</strong>
                        <span>الاسم والتوقيع</span>
                    </div>
                    <div>
                        <strong>مدير الموارد البشرية</strong>
                        <span>الاسم والتوقيع</span>
                    </div>
                    <div>
                        <strong>اعتماد الجهة</strong>
                        <span>الختم الرسمي</span>
                    </div>
                </div>
            </footer>
        </article>
    );
};

export default MasterFile;

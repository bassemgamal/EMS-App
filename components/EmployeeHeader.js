"use client";
import { useEmployee } from '@/context/EmployeeContext';
import styles from './EmployeeHeader.module.css';

const EmployeeHeader = () => {
    const { activeEmployee, employeeHeaderData, leaveSummary } = useEmployee();
    const employeeId = activeEmployee?.employee_id;
    const headerData = employeeHeaderData?.employeeId === employeeId ? employeeHeaderData : null;
    const displayedGrade = headerData?.currentGrade ?? activeEmployee?.current_grade ?? 'غير مسجل';
    const workSystem = headerData?.workSystem ?? activeEmployee?.work_system ?? 'عمل كامل';
    const statusLabel = activeEmployee?.employment_status || 'غير مسجل';

    const leaveStatus = leaveSummary?.activeLeaveStatus || 'لا يوجد';
    const activeLeaveType = leaveSummary?.activeLeaveType;
    const hajjUsed = !!leaveSummary?.hajjUsed;
    const absenceSummary = leaveSummary?.absenceSummary;

    if (!activeEmployee) return null;

    return (
        <div className={styles.header}>
            <div className={styles.info}>
                <div className={styles.avatar}>
                    {activeEmployee.full_name?.charAt(0)}
                </div>
                <div>
                    <h2 className={styles.name}>{activeEmployee.full_name}</h2>
                    <p className={styles.meta}>
                        المسلسل: <span>{activeEmployee.serial_number}</span> |
                        الرقم القومي: <span>{activeEmployee.national_id}</span>
                    </p>
                </div>
            </div>
            <div className={styles.badges}>
                <div className={styles.gradeBadge}>
                    الدرجة الحالية: {displayedGrade}
                </div>
                <div className={styles.badge}>
                    الحالة: {statusLabel}
                </div>
                <div className={styles.workSystemBadge}>
                    نظام العمل: {workSystem}
                </div>
                <div className={styles.leaveBadge}>
                    إجازة/ غياب: {leaveStatus === 'سارية' && activeLeaveType ? `${activeLeaveType} - ` : ''}{leaveStatus}
                    {hajjUsed && <span className={styles.hajjTag}>حج مستخدم</span>}
                </div>
                {!leaveSummary ? (
                    <div className={styles.absenceBadge}>جاري تحميل مؤشر الغياب...</div>
                ) : absenceSummary ? (
                    <div
                        className={`${styles.absenceBadge} ${absenceSummary.eligible ? styles.absenceEligible : ''}`}
                        title={`الفترة: ${absenceSummary.periodStart} إلى ${absenceSummary.periodEnd}`}
                    >
                        غياب: {absenceSummary.totalDays}/30 يوم | متصل: {absenceSummary.longestConsecutiveDays}/15
                        {absenceSummary.eligible && <span>يستحق الفصل</span>}
                    </div>
                ) : (
                    <div className={styles.absenceBadge} title="حدد بداية ونهاية رصيد الإجازات لاحتساب الغياب">
                        الغياب: فترة الرصيد غير محددة
                    </div>
                )}
            </div>
        </div>
    );
};

export default EmployeeHeader;

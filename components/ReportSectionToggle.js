"use client";
import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import Button from '@/components/Button';
import Card from '@/components/Card';
import styles from './ReportSectionToggle.module.css';

const SECTION_LABELS = {
    employee: 'البيانات الأساسية',
    job: 'بيانات الوظيفة',
    appointments: 'التعيينات والتأمينات',
    grade: 'الدرجة الوظيفية',
    gradeHistory: 'سجل الترقيات',
    qualifications: 'المؤهلات العلمية',
    courses: 'الدورات التدريبية',
    performance: 'تقييمات الأداء',
    rewards: 'المكافآت',
    penalties: 'الجزاءات',
    actions: 'الإجراءات الإدارية',
    leaves: 'الإجازات',
    transfers: 'النقل والإعارة والندب',
    financialDeclarations: 'إقرارات الذمة المالية',
    archiveDocuments: 'المستندات المؤرشفة',
};

const DEFAULT_SECTIONS = {
    comprehensive: {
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
    summary: {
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
};

export default function ReportSectionToggle({
    activeTemplate,
    templates,
    onSectionToggle,
    onSave,
}) {
    const { user } = useAuth();
    const canManage = user && ['ADMIN', 'MANAGER'].includes(user.role);

    const [localTemplates, setLocalTemplates] = useState(templates);
    const [localActive, setLocalActive] = useState(activeTemplate || 'comprehensive');

    useEffect(() => {
        if (templates) setLocalTemplates(templates);
        if (activeTemplate) setLocalActive(activeTemplate);
    }, [templates, activeTemplate]);

    const getSections = useCallback(() => {
        return localTemplates[localActive]?.sections || DEFAULT_SECTIONS[localActive] || {};
    }, [localTemplates, localActive]);

    const sections = getSections();

    const handleSectionToggle = (sectionKey) => {
        const next = { ...sections, [sectionKey]: !sections[sectionKey] };
        const updated = {
            ...localTemplates,
            [localActive]: {
                ...localTemplates[localActive],
                sections: next,
            },
        };
        setLocalTemplates(updated);
        onSectionToggle(localActive, next);
    };

    const handleSave = () => {
        onSave(localActive, localTemplates);
    };

    return (
        <Card title="تخصيص أقسام الطباعة" className={styles.card}>
            <div className={styles.templateInfo}>
                <span className={styles.activeLabel}>
                    القالب النشط: <strong>{TEMPLATES_LABELS[localActive]}</strong>
                </span>
            </div>
            <div className={styles.sectionsGrid}>
                {Object.entries(sections).map(([key, enabled]) => (
                    <label key={key} className={styles.sectionLabel}>
                        <input
                            type="checkbox"
                            checked={enabled}
                            onChange={() => handleSectionToggle(key)}
                        />
                        {SECTION_LABELS[key] || key}
                    </label>
                ))}
            </div>
            {canManage && (
                <div className={styles.actions}>
                    <Button variant="primary" size="md" onClick={handleSave} className={styles.saveBtn}>
                        حفظ تخصيص القالب
                    </Button>
                </div>
            )}
        </Card>
    );
}

const TEMPLATES_LABELS = {
    comprehensive: 'الشامل',
    summary: 'المختصر',
};

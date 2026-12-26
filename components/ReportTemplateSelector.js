"use client";
import { useState, useEffect } from 'react';
import Button from '@/components/Button';
import Card from '@/components/Card';
import styles from './ReportTemplateSelector.module.css';

const TEMPLATES = [
    { key: 'comprehensive', label: 'الشامل', description: 'جميع أقسام البيانات التفصيلية' },
    { key: 'summary', label: 'المختصر', description: 'البيانات الأساسية + الدرجة الوظيفية فقط' },
];

export default function ReportTemplateSelector({
    activeTemplate,
    templates,
    onTemplateChange,
}) {
    const [localActive, setLocalActive] = useState(activeTemplate || 'comprehensive');

    useEffect(() => {
        if (activeTemplate) setLocalActive(activeTemplate);
    }, [activeTemplate]);

    const handleTemplateChange = (key) => {
        setLocalActive(key);
        onTemplateChange(key);
    };

    return (
        <Card title="اختيار قالب الطباعة" className={styles.card}>
            <div className={styles.templateSelector}>
                {TEMPLATES.map((t) => {
                    const isActive = localActive === t.key;
                    return (
                        <Button
                            key={t.key}
                            variant={isActive ? 'primary' : 'outline'}
                            size="md"
                            onClick={() => handleTemplateChange(t.key)}
                            className={styles.templateBtn}
                        >
                            <span className={styles.templateName}>
                                {isActive ? '● ' : ''}{t.label}
                            </span>
                            <span className={styles.templateDesc}>{t.description}</span>
                        </Button>
                    );
                })}
            </div>
        </Card>
    );
}

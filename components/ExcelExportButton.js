"use client";
import { useState } from 'react';
import { apiFetch } from '@/utils/api';
import Button from '@/components/Button';
import styles from './ExcelExportButton.module.css';

const EXPORT_COLUMNS = [
    { key: 'employee_id', label: 'رقم الموظف' },
    { key: 'serial_number', label: 'الرقم المسلسل' },
    { key: 'full_name', label: 'الاسم بالكامل' },
    { key: 'national_id', label: 'الرقم القومي' },
    { key: 'employment_status', label: 'الحالة الوظيفية' },
    { key: 'functional_group', label: 'المجموعة الوظيفية' },
    { key: 'current_grade', label: 'الدرجة الحالية' },
    { key: 'phone_number', label: 'رقم الهاتف' },
    { key: 'file_reference', label: 'رقم الملف' },
];

export default function ExcelExportButton({
    employees,
    filters,
    disabled = false,
}) {
    const [exporting, setExporting] = useState(false);

    const handleExport = async () => {
        if (!employees || employees.length === 0) {
            alert('لا توجد بيانات للتصدير.');
            return;
        }
        setExporting(true);
        try {
            const csvContent = generateCSV(employees);
            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.setAttribute('href', url);
            link.setAttribute('download', `تقرير_الموظفين_${new Date().toISOString().slice(0, 10)}.csv`);
            link.style.visibility = 'hidden';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
        } catch (error) {
            console.error('Export failed:', error);
            alert('فشل تصدير البيانات.');
        } finally {
            setExporting(false);
        }
    };

    const generateCSV = (data) => {
        const headers = EXPORT_COLUMNS.map((c) => c.label);
        const rows = data.map((item) =>
            EXPORT_COLUMNS.map((c) => {
                const val = item[c.key] == null ? '' : String(item[c.key]);
                return val.includes(',') || val.includes('"') || val.includes('\n')
                    ? `"${val.replace(/"/g, '""')}"`
                    : val;
            })
        );
        return [headers, ...rows].map((r) => r.join(',')).join('\r\n');
    };

    return (
        <Button
            variant="success"
            size="md"
            onClick={handleExport}
            disabled={disabled || exporting}
            className={styles.exportBtn}
        >
            {exporting ? 'جاري التصدير...' : '📊 تصدير إلى Excel (CSV)'}
        </Button>
    );
}

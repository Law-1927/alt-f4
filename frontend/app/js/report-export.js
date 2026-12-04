// ALTF4 — pure CSV formatting for staff reports.
(function (root) {
    'use strict';

    function escapeCsv(value, isPhone) {
        let text = (value === null || value === undefined) ? '' : String(value);
        const plainPhone = isPhone && /^\+?[0-9][0-9 ()-]*$/.test(text);
        if (!plainPhone && /^[\u0000-\u0020]*[=+\-@]/.test(text)) text = "'" + text;
        if (text.includes('"') || text.includes(',') || text.includes('\n') || text.includes('\r')) {
            return '"' + text.replace(/"/g, '""') + '"';
        }
        return text;
    }

    function buildReportCsv(rows, filters, formatDate, formatTime) {
        const counts = { Pending: 0, Ongoing: 0, Completed: 0, Cancelled: 0 };
        let completedRevenueCentavos = 0;

        rows.forEach((row) => {
            if (Object.prototype.hasOwnProperty.call(counts, row.status)) counts[row.status] += 1;
            if (row.status === 'Completed') {
                completedRevenueCentavos += Math.round(Number(row.total_due_php) * 100);
            }
        });

        const summaryRows = [
            ['SHIMMER & SHIELD CAR COATING - APPOINTMENT REPORT'],
            ['Generated At (Manila)', filters.generatedAt],
            ['Date From', filters.dateFrom || 'All dates'],
            ['Date To', filters.dateTo || 'All dates'],
            ['Status Filter', filters.status || 'All statuses'],
            ['Service Filter', filters.service || 'All services'],
            [],
            ['REPORT SUMMARY'],
            ['Total Appointments', rows.length],
            ['Pending', counts.Pending],
            ['Ongoing', counts.Ongoing],
            ['Completed', counts.Completed],
            ['Cancelled', counts.Cancelled],
            ['Active Bookings', counts.Pending + counts.Ongoing],
            ['Completed Revenue (PHP)', (completedRevenueCentavos / 100).toFixed(2)],
            [],
            ['APPOINTMENT DETAILS'],
        ];
        const headers = [
            'Appointment ID',
            'Reference ID',
            'Date (Manila)',
            'Start Time (Manila)',
            'End Time (Manila)',
            'Duration (Minutes)',
            'Client Name',
            'Client Phone',
            'Client Email',
            'Vehicle Make',
            'Vehicle Model',
            'Plate Number',
            'Service',
            'Status',
            'Total Due (PHP)',
        ];
        const lines = summaryRows.map((row) => row.map((value) => escapeCsv(value, false)).join(','));
        lines.push(headers.map((value) => escapeCsv(value, false)).join(','));

        rows.forEach((row) => {
            const start = new Date(row.starts_at);
            const end = new Date(row.ends_at);
            const client = row.client || {};
            const vehicle = row.vehicle || {};
            const service = row.service || {};
            const values = [
                row.id,
                row.ref_id,
                formatDate(start),
                formatTime(start),
                formatTime(end),
                Math.round((end.getTime() - start.getTime()) / 60000),
                client.full_name || '',
                client.phone || '',
                client.email || '',
                vehicle.make || '',
                vehicle.model || '',
                vehicle.plate_number || '',
                service.name || '',
                row.status,
                row.total_due_php,
            ];
            lines.push(values.map((value, index) => escapeCsv(value, index === 7)).join(','));
        });

        return '\uFEFF' + lines.join('\r\n');
    }

    const api = { buildReportCsv };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.ALT_REPORT_EXPORT = api;
})(typeof window !== 'undefined' ? window : globalThis);

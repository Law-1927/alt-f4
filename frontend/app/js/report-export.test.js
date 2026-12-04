'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { buildReportCsv } = require('./report-export.js');

test('exports report metadata, status totals, revenue, and detailed appointment rows', () => {
    const csv = buildReportCsv([{
        id: 'appointment-1',
        ref_id: 'SS-1001',
        starts_at: '2026-03-04T01:00:00.000Z',
        ends_at: '2026-03-04T03:00:00.000Z',
        total_due_php: 1250.5,
        status: 'Completed',
        client: { full_name: 'Doe, Jamie', phone: '+639171234567', email: 'jamie@example.com' },
        vehicle: { make: 'Toyota', model: 'Vios', plate_number: 'ABC-123' },
        service: { name: 'Wash, Wax' },
    }], {
        generatedAt: 'Mar 4, 2026, 9:00 AM',
        dateFrom: '2026-03-01',
        dateTo: '2026-03-31',
        status: 'Completed',
        service: 'Wash, Wax',
    }, (date) => date.toISOString().slice(0, 10), (date) => date.toISOString().slice(11, 16));

    assert.ok(csv.startsWith('\uFEFF'));
    assert.match(csv, /Generated At \(Manila\),"Mar 4, 2026, 9:00 AM"/);
    assert.match(csv, /Total Appointments,1/);
    assert.match(csv, /Completed Revenue \(PHP\),1250\.50/);
    assert.match(csv, /Appointment ID,Reference ID,Date \(Manila\)/);
    assert.match(csv, /appointment-1,SS-1001,2026-03-04,01:00,03:00,120/);
    assert.match(csv, /"Doe, Jamie"/);
    assert.match(csv, /,Toyota,Vios,ABC-123,"Wash, Wax",Completed,1250\.5/);
    assert.match(csv, /,\+639171234567,/);
});

test('escapes spreadsheet formulas in untrusted report fields', () => {
    const csv = buildReportCsv([{
        id: 'appointment-2',
        ref_id: 'SS-1002',
        starts_at: '2026-03-04T01:00:00.000Z',
        ends_at: '2026-03-04T02:00:00.000Z',
        total_due_php: 100,
        status: 'Pending',
        client: { email: '=HYPERLINK("https://example.com")' },
    }], { generatedAt: 'Now' }, (date) => date.toISOString().slice(0, 10), (date) => date.toISOString().slice(11, 16));

    assert.match(csv, /"'=HYPERLINK\(""https:\/\/example\.com""\)"/);
});

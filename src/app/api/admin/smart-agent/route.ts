import { NextResponse } from 'next/server';

// Disabled: this endpoint scraped job sites whose terms forbid it and was publicly callable.
// Use licensed feeds / employer-submitted jobs instead (see /api/cron).
export async function GET() {
    return NextResponse.json({ error: 'Disabled' }, { status: 410 });
}

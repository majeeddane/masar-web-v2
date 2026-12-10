import { extractEmails, extractSaudiPhones, processRealJobWithAI, stripContacts, guessCompany, keywordCategory, keywordCategoryOrNull } from '@/lib/ai';
import { SAUDI_CITIES } from '@/lib/constants';

export interface IntakeJob {
    id: string;
    raw: string;
    title: string;
    company: string;
    city: string;
    category: string;
    job_type: string;
    experience_level: string;
    description: string;
    phone: string;
    email: string;
    link: string;
    duplicate: boolean;
    hasContact: boolean;
}

// Splits pasted text into separate ads. Separator = a line with no letters/digits (---, ===, ➖➖➖, ━━━, ***).
export function splitAds(text: string): string[] {
    const lines = String(text || '').replace(/\r/g, '').split('\n');
    const ads: string[][] = [[]];
    for (const ln of lines) {
        if (/^[\s\p{P}\p{S}]{3,}$/u.test(ln) && !/[\p{L}\p{N}]/u.test(ln)) ads.push([]);
        else ads[ads.length - 1].push(ln);
    }
    return ads.map(a => a.join('\n').trim()).filter(a => a.length >= 25);
}

const LINK_SKIP = /(whatsapp\.com\/channel|chat\.whatsapp\.com|jobiba\.com|t\.me\/|instagram\.com|facebook\.com|twitter\.com|x\.com\/|snapchat\.com)/i;
export function extractLinks(text: string): string[] {
    const found = (text || '').match(/https?:\/\/[^\s)>\]"'،]+/gi) || [];
    return Array.from(new Set(found.map(u => u.replace(/[.,;!؟]+$/, '')).filter(u => !LINK_SKIP.test(u) && !/wa\.me/i.test(u))));
}

function guessTitle(raw: string): string {
    const lines = raw.split('\n').map(l => l.replace(/[\p{Extended_Pictographic}\u200d\ufe0f*_~#>•▪️●◆■✅📌🔹🔸-]+/gu, ' ').replace(/\s+/g, ' ').trim());
    const ln = lines.find(l => (l.match(/\p{L}/gu) || []).length >= 4 && !/^(https?:|www\.)/i.test(l)) || lines[0] || 'وظيفة';
    return stripContacts(ln).trim().slice(0, 100) || 'وظيفة';
}
export async function parseAd(raw: string, idx: number): Promise<Omit<IntakeJob, 'duplicate'>> {
    const phones = extractSaudiPhones(raw), emails = extractEmails(raw), links = extractLinks(raw);
    const title0 = guessTitle(raw), company0 = guessCompany(raw);
    const city0 = SAUDI_CITIES.find(c => c !== 'الكل' && raw.includes(c)) || 'السعودية';
    const p = await processRealJobWithAI({ title: title0, company: company0 || 'جهة توظيف', description: raw, url: '', location: city0 === 'السعودية' ? '' : `${city0}، السعودية` }, { useAI: true, timeoutMs: 20000 });
    return {
        id: `ad${idx}`,
        raw,
        title: p.title || title0,
        company: company0 || (p.company_name && p.company_name !== 'جهة توظيف' ? p.company_name : ''),
        city: p.city || city0,
        category: keywordCategoryOrNull(title0) ? (p.category && p.category !== 'إدارة' ? p.category : keywordCategoryOrNull(title0)!) : p.category || keywordCategory(title0, raw),
        job_type: p.job_type,
        experience_level: p.experience_level,
        description: p.description,
        phone: phones[0] || '',
        email: emails[0] || '',
        link: links[0] || '',
        hasContact: !!(phones[0] || emails[0] || links[0]),
    };
}

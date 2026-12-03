import { NextRequest, NextResponse } from 'next/server';

function extractBearerToken(req: NextRequest): string | null {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  return token.length > 0 ? token : null;
}

export async function GET(req: NextRequest) {
  const token = extractBearerToken(req);
  if (!token) {
    return NextResponse.json({ error: 'Missing Authorization Bearer token' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const spreadsheetId = (searchParams.get('spreadsheetId') || '').trim();
  const sheetTitle = (searchParams.get('sheetTitle') || '').trim();
  const rangeParam = (searchParams.get('range') || '').trim();

  if (!spreadsheetId) {
    return NextResponse.json({ error: 'spreadsheetId is required' }, { status: 400 });
  }

  const safeId = encodeURIComponent(spreadsheetId);

  try {
    // Always fetch spreadsheet metadata first to discover real tab names rather than assuming "Sheet1"
    const metaRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${safeId}?fields=spreadsheetId,spreadsheetUrl,properties(title),sheets(properties(sheetId,title,gridProperties(rowCount,columnCount)))`,
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    const metaData = await metaRes.json();
    if (!metaRes.ok) {
      return NextResponse.json(metaData, { status: metaRes.status });
    }

    const sheets: Array<{ properties?: { sheetId?: number; title?: string } }> = metaData.sheets || [];
    const targetSheet =
      sheetTitle ||
      sheets[0]?.properties?.title ||
      '';

    if (!targetSheet) {
      return NextResponse.json({
        spreadsheetId: metaData.spreadsheetId,
        spreadsheetUrl: metaData.spreadsheetUrl,
        title: metaData.properties?.title || 'Untitled Spreadsheet',
        sheets: [],
        activeSheet: '',
        values: [],
      });
    }

    const effectiveRange = rangeParam || `'${targetSheet.replace(/'/g, "''")}'!A1:G40`;
    const safeRange = encodeURIComponent(effectiveRange);

    const valuesRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values/${safeRange}?valueRenderOption=FORMATTED_VALUE`,
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    const valuesData = await valuesRes.json();

    return NextResponse.json(
      {
        spreadsheetId: metaData.spreadsheetId,
        spreadsheetUrl: metaData.spreadsheetUrl,
        title: metaData.properties?.title || 'Untitled Spreadsheet',
        sheets: sheets.map((s) => ({
          sheetId: s.properties?.sheetId,
          title: s.properties?.title || '',
        })),
        activeSheet: targetSheet,
        range: valuesData.range || effectiveRange,
        values: valuesData.values || [],
      },
      { status: valuesRes.status }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Google Sheets API request failed' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const token = extractBearerToken(req);
  if (!token) {
    return NextResponse.json({ error: 'Missing Authorization Bearer token' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const action = body.action as 'createBriefingModel' | 'appendRows';

    if (action === 'appendRows') {
      const spreadsheetId = typeof body.spreadsheetId === 'string' ? body.spreadsheetId.trim() : '';
      const sheetTitle = typeof body.sheetTitle === 'string' ? body.sheetTitle.trim() : '';
      const rows = Array.isArray(body.rows) ? body.rows : [];

      if (!spreadsheetId || !sheetTitle || rows.length === 0) {
        return NextResponse.json(
          { error: 'spreadsheetId, sheetTitle, and non-empty rows are required' },
          { status: 400 }
        );
      }

      const safeId = encodeURIComponent(spreadsheetId);
      const safeRange = encodeURIComponent(`'${sheetTitle.replace(/'/g, "''")}'!A1`);
      const res = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values/${safeRange}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ values: rows }),
        }
      );
      const data = await res.json();
      return NextResponse.json(data, { status: res.status });
    }

    // Default action: create a structured Banking Briefing Financial Model spreadsheet with live formulas
    const title =
      typeof body.title === 'string' && body.title.trim()
        ? body.title.trim()
        : `FEEL Again Banking Briefing Model (${new Date().toISOString().slice(0, 10)})`;

    const calcBeneficiaries = Number(body.calcBeneficiaries) || 1000;
    const calcPsychologists = Number(body.calcPsychologists) || 20;
    const calcMixedRate = Math.min(100, Math.max(15, Number(body.calcMixedRate) || 15));

    const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        properties: { title },
        sheets: [
          { properties: { title: 'Executive KPI Matrix' } },
          { properties: { title: 'Blended Finance Simulator' } },
        ],
      }),
    });
    const created = await createRes.json();
    if (!createRes.ok) {
      return NextResponse.json(created, { status: createRes.status });
    }

    const newId = encodeURIComponent(created.spreadsheetId);

    // Populate with real [Quantity * Value * Period] formulas using USER_ENTERED
    const kpiRows = [
      ['Metric / Stream', 'Quantity', 'Value', 'Period', 'Calculated Output (Formula)', 'Classification', 'Source / Origin'],
      ['As-Is National Coverage (1%)', 4000, 25, 1, '=B2*C2*D2', 'FACT (Structural Baseline)', 'dashboard.feelagain.me / NBU Briefing'],
      ['To-Be Digital Bus Coverage (15% Reserve)', 5700, 88, 1, '=B3*C3*D3', 'ASSUMPTION (Conservative 15% of 38,000)', 'WHO/UNICEF Reserve x Digital Routing'],
      ['Shadow Sector Annual Flow (Lower Bound, EUR)', 5000, 800, 12, '=B4*C4*D4', 'FACT (Bank Escrow Gap)', '5,000 practitioners x €800 course eq.'],
      ['Shadow Sector Annual Flow (Upper Bound, EUR)', 8000, 666.67, 12, '=ROUND(B5*C5*D5,0)', 'FACT (Bank Escrow Upper Bound)', '8,000 practitioners (€64M ceiling)'],
      ['Converted FOP Bank Accounts (50% Formalization)', 8000, 1, 1.25, '=B6*C6*D6', 'ASSUMPTION (Conservative 50% + Ecosystem)', 'Veterans Financial Inclusion Charter'],
      ['EBRD / World Bank Portfolio Guarantee (EUR)', 250, 1000000, 1, '=B7*C7*D7', 'FACT (Outcome Audit Gap)', 'EBRD / World Bank Recovery Allocation'],
      ['Infrastructure Cost to State (USD)', 1, 0, 1, '=B8*C8*D8', 'FACT ($5M Consortium CapEx Sunk)', 'FEEL Again Consortium Ledger'],
      ['Overhead Compression (Baseline vs Target %)', 0.30, 0.03, 1, '=B9-C9', 'FACT / TARGET (30% -> 3-7% Bus Fee)', 'FEEL Again Interoperability Spec'],
      ['Total Annual Shadow Cash Target Range Midpoint (EUR)', '', '', '', '=AVERAGE(E4:E5)', 'DERIVED FORMULA', 'Average of E4 and E5'],
    ];

    const simRows = [
      ['Blended Finance & Train-for-Care Model', 'Input / Formula', 'Unit', 'Formula Reference / Basis'],
      ['Direct Sponsored Beneficiaries', calcBeneficiaries, 'persons', 'User Input'],
      ['Trained Psychologists (Step 20)', calcPsychologists, 'clinicians', 'User Input'],
      ['Sponsor Contribution Share', calcMixedRate / 100, 'ratio', 'Blended Finance Slider (15% - 100%)'],
      ['Training Cohort Size', 20, 'psychologists/group', 'Canonical Program Parameter'],
      ['Training Cohort Cost', 90000, 'EUR/group', 'Canonical Program Cost'],
      ['Pro-Bono Hours per Student', 150, 'hours', 'Canonical Obligation'],
      ['Internal EMDR/VR Sessions per Beneficiary', 12, 'sessions', 'FEEL Again Clinical Protocol'],
      ['WHO Market Standard Course Value', 800, 'EUR/beneficiary', '=16*50 (16 sessions x €50/hr)'],
      ['Added Beneficiaries via Train-for-Care', '=(B3/B5)*(B5*B7/B8)', 'persons', 'Quantity x Hours / Sessions'],
      ['Total Beneficiaries Covered', '=B2+B10', 'persons', 'Direct + Train-for-Care'],
      ['Total Program Actual Cost', '=(B2*B9)+((B3/B5)*B6)', 'EUR', 'Direct Market Cost + Training Cost'],
      ['Effective Cost per Beneficiary', '=IF(B11>0,B12/B11,B9)', 'EUR/person', 'Blended Unit Cost'],
      ['Sponsor Contribution Amount', '=B12*B4', 'EUR', 'Actual Cost x Sponsor Share'],
      ['Partner Pool Match (1 - Share)', '=B12-B14', 'EUR', 'Co-funded Blended Pool'],
      ['Crowdfunding Allocation (10% of Match)', '=B15*0.10', 'EUR', '10% Match Ratio'],
      ['Corporate Philanthropy (25% of Match)', '=B15*0.25', 'EUR', '25% Match Ratio'],
      ['Institutional Donors & Foundations (65% of Match)', '=B15*0.65', 'EUR', '65% Match Ratio'],
      ['Total Market Value Delivered', '=B11*B9', 'EUR', 'Total Beneficiaries x WHO Market Value'],
      ['Capital Leverage Multiplier', '=IF(B14>0,B19/B14,0)', 'x', 'Market Value / Sponsor Contribution'],
    ];

    await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${newId}/values:batchUpdate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          { range: "'Executive KPI Matrix'!A1:G10", values: kpiRows },
          { range: "'Blended Finance Simulator'!A1:D20", values: simRows },
        ],
      }),
    });

    return NextResponse.json({
      spreadsheetId: created.spreadsheetId,
      spreadsheetUrl: created.spreadsheetUrl,
      title: created.properties?.title || title,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to write to Google Sheets' },
      { status: 500 }
    );
  }
}

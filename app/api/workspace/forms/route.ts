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
  const rawFormId = (searchParams.get('formId') || '').trim();

  if (!rawFormId) {
    return NextResponse.json({ error: 'formId is required' }, { status: 400 });
  }

  // Always URL-encode formId per Google Forms integration guidelines
  const safeFormId = encodeURIComponent(rawFormId);

  try {
    const [formRes, responsesRes] = await Promise.all([
      fetch(`https://forms.googleapis.com/v1/forms/${safeFormId}`, {
        headers: { Authorization: `Bearer ${token}` },
      }),
      fetch(`https://forms.googleapis.com/v1/forms/${safeFormId}/responses`, {
        headers: { Authorization: `Bearer ${token}` },
      }),
    ]);

    const formData = await formRes.json();
    if (!formRes.ok) {
      return NextResponse.json(formData, { status: formRes.status });
    }

    const responsesData = responsesRes.ok ? await responsesRes.json() : { responses: [] };
    return NextResponse.json({
      form: formData,
      responses: responsesData.responses || [],
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Google Forms API request failed' },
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
    const title =
      typeof body.title === 'string' && body.title.trim()
        ? body.title.trim()
        : 'FEEL Again — Banking Stakeholder Readiness & Charter Verification';

    const createRes = await fetch('https://forms.googleapis.com/v1/forms', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        info: {
          title,
          documentTitle: title,
        },
      }),
    });

    const createdForm = await createRes.json();
    if (!createRes.ok) {
      return NextResponse.json(createdForm, { status: createRes.status });
    }

    const safeFormId = encodeURIComponent(createdForm.formId);
    const updateRes = await fetch(`https://forms.googleapis.com/v1/forms/${safeFormId}:batchUpdate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        includeFormInResponse: true,
        requests: [
          {
            updateFormInfo: {
              info: {
                description:
                  'Structured intake for banking partners, NBU/IFI reviewers, and MHPSS escrow stakeholders referencing dashboard.feelagain.me.',
              },
              updateMask: 'description',
            },
          },
          {
            createItem: {
              item: {
                title: 'Institution Name & Stakeholder Category (Commercial Bank, NBU, EBRD/IFI, Donor)',
                questionItem: {
                  question: {
                    required: true,
                    textQuestion: { paragraph: false },
                  },
                },
              },
              location: { index: 0 },
            },
          },
          {
            createItem: {
              item: {
                title: 'Primary Operational Mandate',
                questionItem: {
                  question: {
                    required: true,
                    choiceQuestion: {
                      type: 'RADIO',
                      options: [
                        { value: 'Bank Escrow & FOP Detinization (€48-64M Flow)' },
                        { value: 'Veterans Financial Inclusion Charter KPIs' },
                        { value: 'MHEI Macroeconomic Data Custody (NBU)' },
                        { value: 'Outcome-Based Infrastructure Guarantee Audit (€250M)' },
                      ],
                    },
                  },
                },
              },
              location: { index: 1 },
            },
          },
          {
            createItem: {
              item: {
                title: 'Target Pilot Volume (USD / EUR Commitment or Cohort Beneficiaries)',
                questionItem: {
                  question: {
                    required: false,
                    textQuestion: { paragraph: false },
                  },
                },
              },
              location: { index: 2 },
            },
          },
        ],
      }),
    });

    const updatedData = await updateRes.json();
    return NextResponse.json(updatedData.form || createdForm, { status: updateRes.status });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create Google Form' },
      { status: 500 }
    );
  }
}

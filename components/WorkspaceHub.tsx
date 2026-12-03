'use client';

import React, { useState, useCallback, useEffect } from 'react';
import type { User } from 'firebase/auth';
import {
  FileSpreadsheet,
  FolderOpen,
  ClipboardList,
  Search,
  RefreshCw,
  Trash2,
  ExternalLink,
  Plus,
  LogOut,
  FileText,
  FileDown,
  Upload,
  Download,
  Users,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import type { Clinician } from '@/lib/data';
import { parseClinicianCsv, CLINICIAN_CSV_TEMPLATE } from '@/lib/csv';
import GoogleSignInButton from './GoogleSignInButton';
import ConfirmActionModal, { PendingConfirmation } from './ConfirmActionModal';

declare global {
  interface Window {
    gapi?: {
      load: (api: string, cb: { callback: () => void; onerror?: () => void } | (() => void)) => void;
    };
    google?: {
      picker?: {
        PickerBuilder: new () => {
          addView: (view: unknown) => unknown;
          setOAuthToken: (token: string) => unknown;
          setCallback: (cb: (data: PickerResponseData) => void) => unknown;
          setOrigin: (origin: string) => unknown;
          build: () => { setVisible: (visible: boolean) => void };
        };
        ViewId: {
          DOCS: unknown;
          SPREADSHEETS: unknown;
          FORMS: unknown;
        };
        Action: {
          PICKED: string;
          CANCEL: string;
        };
      };
    };
  }
}

interface PickerDoc {
  id: string;
  name: string;
  mimeType: string;
  url?: string;
}

interface PickerResponseData {
  action: string;
  docs?: PickerDoc[];
}

interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  webViewLink?: string;
}

interface SheetTabInfo {
  sheetId?: number;
  title: string;
}

interface SheetSnapshot {
  spreadsheetId: string;
  spreadsheetUrl?: string;
  title: string;
  sheets: SheetTabInfo[];
  activeSheet: string;
  range?: string;
  values: string[][];
}

interface FormDetails {
  formId: string;
  info?: { title?: string; description?: string };
  responderUri?: string;
  items?: Array<{ itemId?: string; title?: string }>;
}

interface FormResponseItem {
  responseId?: string;
  lastSubmittedTime?: string;
  respondentEmail?: string;
  answers?: Record<string, { textAnswers?: { answers?: Array<{ value?: string }> } }>;
}

export interface WorkspaceHubProps {
  user: User | null;
  accessToken: string | null;
  needsAuth: boolean;
  isLoggingIn: boolean;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onRequireReauth: () => void;
  simulationInputs: {
    beneficiaries: number;
    psychologists: number;
    mixedRate: number;
  };
  briefingMarkdown: string;
  clinicianCount: number;
  onImportClinicians: (records: Clinician[], mode: 'merge' | 'replace') => void;
  onOpenRegistry: () => void;
  onExportPdf: () => Promise<void> | void;
  isExportingPdf?: boolean;
}

function isSafeHttpsUrl(url?: string): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

let pickerScriptPromise: Promise<void> | null = null;
function loadGooglePickerApi(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Picker is browser-only'));
  }
  if (window.google?.picker) {
    return Promise.resolve();
  }
  if (!pickerScriptPromise) {
    pickerScriptPromise = new Promise<void>((resolve, reject) => {
      const existing = document.querySelector('script[src="https://apis.google.com/js/api.js"]');
      const initPicker = () => {
        if (!window.gapi) {
          reject(new Error('Google API script loaded without gapi'));
          return;
        }
        window.gapi.load('picker', {
          callback: () => resolve(),
          onerror: () => reject(new Error('Failed to load Google Picker module')),
        });
      };

      if (existing) {
        if (window.gapi) {
          initPicker();
        } else {
          existing.addEventListener('load', initPicker, { once: true });
          existing.addEventListener('error', () => reject(new Error('Failed to load gapi script')), {
            once: true,
          });
        }
        return;
      }

      const script = document.createElement('script');
      script.src = 'https://apis.google.com/js/api.js';
      script.async = true;
      script.defer = true;
      script.onload = initPicker;
      script.onerror = () => reject(new Error('Failed to load https://apis.google.com/js/api.js'));
      document.head.appendChild(script);
    });
  }
  return pickerScriptPromise;
}

export default function WorkspaceHub({
  user,
  accessToken,
  needsAuth,
  isLoggingIn,
  onSignIn,
  onSignOut,
  onRequireReauth,
  simulationInputs,
  briefingMarkdown,
  clinicianCount,
  onImportClinicians,
  onOpenRegistry,
  onExportPdf,
  isExportingPdf = false,
}: WorkspaceHubProps) {
  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);
  const [driveSearch, setDriveSearch] = useState('');
  const [loadingDrive, setLoadingDrive] = useState(false);

  const [selectedSpreadsheet, setSelectedSpreadsheet] = useState<SheetSnapshot | null>(null);
  const [spreadsheetIdInput, setSpreadsheetIdInput] = useState('');
  const [loadingSheet, setLoadingSheet] = useState(false);

  const [formIdInput, setFormIdInput] = useState('');
  const [formDetails, setFormDetails] = useState<FormDetails | null>(null);
  const [formResponses, setFormResponses] = useState<FormResponseItem[]>([]);
  const [loadingForm, setLoadingForm] = useState(false);

  const [pickedFile, setPickedFile] = useState<PickerDoc | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  // Clinician CSV Import state
  const [csvSourceName, setCsvSourceName] = useState<string>('');
  const [csvRecords, setCsvRecords] = useState<Clinician[]>([]);
  const [csvErrors, setCsvErrors] = useState<string[]>([]);
  const [csvTotalRows, setCsvTotalRows] = useState<number>(0);
  const [csvImportMode, setCsvImportMode] = useState<'merge' | 'replace'>('merge');
  const [loadingCsvDrive, setLoadingCsvDrive] = useState(false);

  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmation | null>(null);
  const [isMutating, setIsMutating] = useState(false);

  const handleApiError = useCallback(
    (status: number, fallback: string, errPayload?: { error?: string | { message?: string } }) => {
      if (status === 401) {
        onRequireReauth();
      }
      const msg =
        typeof errPayload?.error === 'string'
          ? errPayload.error
          : errPayload?.error?.message || fallback;
      setStatusMessage({ type: 'err', text: msg });
    },
    [onRequireReauth]
  );

  const loadDriveFiles = useCallback(
    async (queryTerm = '') => {
      if (!accessToken) {
        onRequireReauth();
        return;
      }
      setLoadingDrive(true);
      setStatusMessage(null);
      try {
        const params = new URLSearchParams({ pageSize: '15' });
        if (queryTerm.trim()) params.set('q', queryTerm.trim());

        const res = await fetch(`/api/workspace/drive?${params.toString()}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const data = await res.json();
        if (!res.ok) {
          handleApiError(res.status, 'Unable to read Google Drive files.', data);
          return;
        }
        setDriveFiles(Array.isArray(data.files) ? data.files : []);
      } catch (err) {
        setStatusMessage({
          type: 'err',
          text: err instanceof Error ? err.message : 'Drive request failed.',
        });
      } finally {
        setLoadingDrive(false);
      }
    },
    [accessToken, handleApiError, onRequireReauth]
  );

  useEffect(() => {
    if (accessToken && driveFiles.length === 0) {
      loadDriveFiles();
    }
  }, [accessToken, driveFiles.length, loadDriveFiles]);

  const loadSpreadsheet = useCallback(
    async (targetId: string, sheetTitle?: string) => {
      if (!accessToken) {
        onRequireReauth();
        return;
      }
      const trimmed = targetId.trim();
      if (!trimmed) return;
      setLoadingSheet(true);
      setStatusMessage(null);
      try {
        const params = new URLSearchParams({ spreadsheetId: trimmed });
        if (sheetTitle) params.set('sheetTitle', sheetTitle);
        const res = await fetch(`/api/workspace/sheets?${params.toString()}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const data = await res.json();
        if (!res.ok) {
          handleApiError(res.status, 'Unable to read Google Sheet.', data);
          return;
        }
        setSelectedSpreadsheet(data);
        setSpreadsheetIdInput(trimmed);
      } catch (err) {
        setStatusMessage({
          type: 'err',
          text: err instanceof Error ? err.message : 'Sheets request failed.',
        });
      } finally {
        setLoadingSheet(false);
      }
    },
    [accessToken, handleApiError, onRequireReauth]
  );

  const loadForm = useCallback(
    async (targetFormId: string) => {
      if (!accessToken) {
        onRequireReauth();
        return;
      }
      const trimmed = targetFormId.trim();
      if (!trimmed) return;
      setLoadingForm(true);
      setStatusMessage(null);
      try {
        const params = new URLSearchParams({ formId: trimmed });
        const res = await fetch(`/api/workspace/forms?${params.toString()}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const data = await res.json();
        if (!res.ok) {
          handleApiError(res.status, 'Unable to read Google Form.', data);
          return;
        }
        setFormDetails(data.form || null);
        setFormResponses(Array.isArray(data.responses) ? data.responses : []);
        setFormIdInput(trimmed);
      } catch (err) {
        setStatusMessage({
          type: 'err',
          text: err instanceof Error ? err.message : 'Forms request failed.',
        });
      } finally {
        setLoadingForm(false);
      }
    },
    [accessToken, handleApiError, onRequireReauth]
  );

  const openGooglePicker = async () => {
    if (!accessToken) {
      onRequireReauth();
      return;
    }
    setStatusMessage(null);
    try {
      await loadGooglePickerApi();
      const pickerNs = window.google?.picker;
      if (!pickerNs) {
        throw new Error('Google Picker library unavailable.');
      }

      const pickerOrigin =
        window.location.ancestorOrigins && window.location.ancestorOrigins.length > 0
          ? window.location.ancestorOrigins[window.location.ancestorOrigins.length - 1]
          : window.location.origin;

      const builder = new pickerNs.PickerBuilder() as {
        addView: (view: unknown) => typeof builder;
        setOAuthToken: (token: string) => typeof builder;
        setCallback: (cb: (data: PickerResponseData) => void) => typeof builder;
        setOrigin: (origin: string) => typeof builder;
        build: () => { setVisible: (visible: boolean) => void };
      };

      const picker = builder
        .addView(pickerNs.ViewId.DOCS)
        .addView(pickerNs.ViewId.SPREADSHEETS)
        .addView(pickerNs.ViewId.FORMS)
        .setOAuthToken(accessToken)
        .setOrigin(pickerOrigin)
        .setCallback((data: PickerResponseData) => {
          if (data.action === pickerNs.Action.PICKED && data.docs && data.docs.length > 0) {
            const doc = data.docs[0];
            setPickedFile(doc);
            setStatusMessage({
              type: 'ok',
              text: `Selected "${doc.name}" via Google Picker.`,
            });
            if (doc.mimeType === 'application/vnd.google-apps.spreadsheet') {
              loadSpreadsheet(doc.id);
            } else if (doc.mimeType === 'application/vnd.google-apps.form') {
              loadForm(doc.id);
            } else if (
              doc.mimeType === 'text/csv' ||
              doc.name.toLowerCase().endsWith('.csv')
            ) {
              loadDriveCsv(doc.id, doc.name);
            }
          }
        })
        .build();

      picker.setVisible(true);
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to open Google Picker.',
      });
    }
  };

  const applyParsedCsvText = useCallback((sourceLabel: string, rawText: string) => {
    const parsed = parseClinicianCsv(rawText);
    setCsvSourceName(sourceLabel);
    setCsvRecords(parsed.records);
    setCsvErrors(parsed.errors);
    setCsvTotalRows(parsed.totalRows);
    if (parsed.records.length > 0) {
      setStatusMessage({
        type: 'ok',
        text: `Parsed ${parsed.records.length} clinician record(s) from "${sourceLabel}". Review and apply to update the registry.`,
      });
    } else {
      setStatusMessage({
        type: 'err',
        text: parsed.errors[0] || `No valid clinician records found in "${sourceLabel}".`,
      });
    }
  }, []);

  const handleLocalCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 2_000_000) {
      setStatusMessage({ type: 'err', text: 'CSV file exceeds 2 MB limit.' });
      return;
    }
    try {
      const text = await file.text();
      applyParsedCsvText(file.name, text);
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to read CSV file.',
      });
    }
  };

  const loadDriveCsv = useCallback(
    async (fileId: string, fileName: string) => {
      if (!accessToken) {
        onRequireReauth();
        return;
      }
      setLoadingCsvDrive(true);
      setStatusMessage(null);
      try {
        const params = new URLSearchParams({ fileId, download: '1' });
        const res = await fetch(`/api/workspace/drive?${params.toString()}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const data = await res.json();
        if (!res.ok) {
          handleApiError(res.status, `Unable to download CSV "${fileName}".`, data);
          return;
        }
        applyParsedCsvText(fileName, typeof data.content === 'string' ? data.content : '');
      } catch (err) {
        setStatusMessage({
          type: 'err',
          text: err instanceof Error ? err.message : 'Failed to import CSV from Google Drive.',
        });
      } finally {
        setLoadingCsvDrive(false);
      }
    },
    [accessToken, applyParsedCsvText, handleApiError, onRequireReauth]
  );

  const handleDownloadCsvTemplate = () => {
    const blob = new Blob([CLINICIAN_CSV_TEMPLATE], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'feelagain-clinician-registry-template.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleApplyCsvToRegistry = () => {
    if (csvRecords.length === 0) return;
    if (csvImportMode === 'replace') {
      setPendingConfirm({
        title: 'Replace Existing Clinician Registry?',
        description: `This will replace the current ${clinicianCount} clinician record(s) in the active registry with ${csvRecords.length} record(s) parsed from "${csvSourceName}".`,
        affectedItems: csvRecords.slice(0, 5).map((r) => `${r.id} · ${r.name} (${r.spec})`),
        confirmLabel: 'Replace Registry',
        isDestructive: true,
        onConfirm: () => {
          onImportClinicians(csvRecords, 'replace');
          setStatusMessage({
            type: 'ok',
            text: `Clinician Registry replaced with ${csvRecords.length} imported record(s).`,
          });
        },
      });
      return;
    }

    onImportClinicians(csvRecords, 'merge');
    setStatusMessage({
      type: 'ok',
      text: `Merged ${csvRecords.length} clinician record(s) into the registry.`,
    });
  };

  // Confirmation-gated Workspace mutations
  const requestSaveBriefingDoc = () => {
    if (!accessToken) {
      onRequireReauth();
      return;
    }
    const title = `FEEL Again Banking Executive Briefing (${new Date().toISOString().slice(0, 10)})`;
    setPendingConfirm({
      title: 'Save Executive Briefing to Google Drive?',
      description:
        'This will create a new Google Doc in your Google Drive containing the verified banking briefing, Critical Fact-Checking & Data Origin citations (dashboard.feelagain.me), and Strategic Recommendation (feelagain.me).',
      affectedItems: [title, 'Target format: Google Docs document'],
      confirmLabel: 'Create Google Doc',
      onConfirm: async () => {
        const res = await fetch('/api/workspace/drive', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            title,
            content: briefingMarkdown,
            asGoogleDoc: true,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          handleApiError(res.status, 'Failed to create Google Doc.', data);
          return;
        }
        setStatusMessage({
          type: 'ok',
          text: `Saved "${data.name || title}" to Google Drive.`,
        });
        await loadDriveFiles(driveSearch);
      },
    });
  };

  const requestExportFinancialSheet = () => {
    if (!accessToken) {
      onRequireReauth();
      return;
    }
    const title = `FEEL Again Banking Financial Model (${new Date().toISOString().slice(0, 10)})`;
    setPendingConfirm({
      title: 'Create Formula-Driven Banking Spreadsheet?',
      description:
        'This will create a new Google Sheets workbook with live spreadsheet formulas (=Quantity*Value*Period) across two tabs: Executive KPI Matrix and Blended Finance Simulator.',
      affectedItems: [
        title,
        `Simulator inputs: ${simulationInputs.beneficiaries} beneficiaries, ${simulationInputs.psychologists} psychologists, ${simulationInputs.mixedRate}% share`,
      ],
      confirmLabel: 'Create Google Sheet',
      onConfirm: async () => {
        const res = await fetch('/api/workspace/sheets', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            action: 'createBriefingModel',
            title,
            calcBeneficiaries: simulationInputs.beneficiaries,
            calcPsychologists: simulationInputs.psychologists,
            calcMixedRate: simulationInputs.mixedRate,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          handleApiError(res.status, 'Failed to create Google Sheet.', data);
          return;
        }
        setStatusMessage({
          type: 'ok',
          text: `Created Google Sheet "${data.title}".`,
        });
        if (data.spreadsheetId) {
          await loadSpreadsheet(data.spreadsheetId);
        }
        await loadDriveFiles(driveSearch);
      },
    });
  };

  const requestAppendAuditRow = () => {
    if (!accessToken || !selectedSpreadsheet || !selectedSpreadsheet.activeSheet) return;
    const timestamp = new Date().toISOString();
    setPendingConfirm({
      title: `Append Briefing Snapshot to "${selectedSpreadsheet.title}"?`,
      description:
        'This will append a timestamped snapshot row with live spreadsheet formulas to the active worksheet tab.',
      affectedItems: [
        `Spreadsheet: ${selectedSpreadsheet.title}`,
        `Tab: ${selectedSpreadsheet.activeSheet}`,
        `Row: ${timestamp} | Beneficiaries: ${simulationInputs.beneficiaries}`,
      ],
      confirmLabel: 'Append Row',
      onConfirm: async () => {
        const res = await fetch('/api/workspace/sheets', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            action: 'appendRows',
            spreadsheetId: selectedSpreadsheet.spreadsheetId,
            sheetTitle: selectedSpreadsheet.activeSheet,
            rows: [
              [
                `Snapshot ${timestamp.slice(0, 16)}`,
                simulationInputs.beneficiaries,
                800,
                simulationInputs.mixedRate / 100,
                '=INDIRECT("R[0]C[-3]",FALSE)*INDIRECT("R[0]C[-2]",FALSE)*INDIRECT("R[0]C[-1]",FALSE)',
                'USER SNAPSHOT (formula)',
                'dashboard.feelagain.me',
              ],
            ],
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          handleApiError(res.status, 'Failed to append row.', data);
          return;
        }
        setStatusMessage({ type: 'ok', text: 'Appended formula row to spreadsheet.' });
        await loadSpreadsheet(selectedSpreadsheet.spreadsheetId, selectedSpreadsheet.activeSheet);
      },
    });
  };

  const requestCreateStakeholderForm = () => {
    if (!accessToken) {
      onRequireReauth();
      return;
    }
    const title = `FEEL Again Banking Partner Charter Intake (${new Date().toISOString().slice(0, 10)})`;
    setPendingConfirm({
      title: 'Create Stakeholder Briefing Google Form?',
      description:
        'This will create a new Google Form in your account with 3 structured institutional intake questions for commercial banks, NBU, and EBRD/IFI reviewers.',
      affectedItems: [title, '3 structured questions (Institution, Mandate, Pilot Volume)'],
      confirmLabel: 'Create Google Form',
      onConfirm: async () => {
        const res = await fetch('/api/workspace/forms', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ title }),
        });
        const data = await res.json();
        if (!res.ok) {
          handleApiError(res.status, 'Failed to create Google Form.', data);
          return;
        }
        setFormDetails(data);
        setFormIdInput(data.formId || '');
        setFormResponses([]);
        setStatusMessage({
          type: 'ok',
          text: `Created Google Form "${data.info?.title || title}".`,
        });
        await loadDriveFiles(driveSearch);
      },
    });
  };

  const requestTrashFile = (file: DriveFileItem) => {
    if (!accessToken) {
      onRequireReauth();
      return;
    }
    setPendingConfirm({
      title: `Move "${file.name}" to Google Drive Trash?`,
      description:
        'This action moves the selected file to Google Drive Trash. You can restore it from Google Drive Trash if needed.',
      affectedItems: [`File: ${file.name}`, `ID: ${file.id}`],
      confirmLabel: 'Move to Trash',
      isDestructive: true,
      onConfirm: async () => {
        const res = await fetch(
          `/api/workspace/drive?fileId=${encodeURIComponent(file.id)}`,
          {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${accessToken}` },
          }
        );
        const data = await res.json();
        if (!res.ok) {
          handleApiError(res.status, 'Failed to move file to trash.', data);
          return;
        }
        setStatusMessage({ type: 'ok', text: `Moved "${file.name}" to Trash.` });
        await loadDriveFiles(driveSearch);
      },
    });
  };

  const executeConfirmedAction = async () => {
    if (!pendingConfirm) return;
    setIsMutating(true);
    try {
      await pendingConfirm.onConfirm();
    } finally {
      setIsMutating(false);
      setPendingConfirm(null);
    }
  };

  return (
    <div className="space-y-8">
      <ConfirmActionModal
        pending={pendingConfirm}
        isBusy={isMutating}
        onCancel={() => setPendingConfirm(null)}
        onConfirm={executeConfirmedAction}
      />

      {/* Workspace Authentication Strip */}
      <div className="flex flex-col gap-4 rounded-xl border border-white/10 bg-[#050A15] p-6 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-widest text-[#D4A017]">
            Google Workspace Operations · Drive · Sheets · Forms · Picker
          </div>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-white">
            Institutional Document, Model & Intake Workspace
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            {user && !needsAuth
              ? `Authenticated as ${user.email || user.displayName || 'Google User'}. Access tokens remain strictly in browser memory.`
              : 'Sign in with Google to browse files with Picker, export formula-driven Sheets models, save briefing docs to Drive, and collect Forms intake.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {needsAuth || !accessToken ? (
            <GoogleSignInButton onClick={onSignIn} disabled={isLoggingIn} />
          ) : (
            <>
              <button
                type="button"
                onClick={openGooglePicker}
                className="inline-flex items-center gap-2 rounded-lg border border-[#00F5FF]/40 bg-[#00F5FF]/10 px-4 py-2 text-xs font-semibold text-[#00F5FF] hover:bg-[#00F5FF]/20 cursor-pointer transition-colors"
              >
                <FolderOpen className="h-4 w-4" />
                Open Google Picker
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-white/5 hover:text-white cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </>
          )}
        </div>
      </div>

      {statusMessage && (
        <div
          className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-sm ${
            statusMessage.type === 'ok'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              : 'border-red-500/30 bg-red-500/10 text-red-300'
          }`}
        >
          {statusMessage.type === 'ok' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {pickedFile && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#00F5FF]/30 bg-[#050A15] p-4 sm:flex-row sm:items-center">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-widest text-[#00F5FF]">
              Active Picker Selection
            </div>
            <div className="mt-1 text-sm font-semibold text-white">{pickedFile.name}</div>
            <div className="text-xs font-mono text-slate-400">{pickedFile.mimeType}</div>
          </div>
          {isSafeHttpsUrl(pickedFile.url) && (
            <a
              href={pickedFile.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/5"
            >
              Open in Google <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      )}

      {/* Action Grid: Briefing Export to Drive, Sheets Model, Forms Intake */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#050A15] p-5">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-slate-400">
              <FileText className="h-4 w-4 text-[#D4A017]" />
              Google Drive
            </div>
            <h3 className="mt-2 text-base font-semibold text-white">Export Briefing Document</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              Creates an institutional briefing Google Doc with Critical Fact-Checking &amp; Strategic Recommendation sections.
            </p>
          </div>
          <div className="mt-4 flex flex-col gap-2">
            <button
              type="button"
              disabled={!accessToken}
              onClick={requestSaveBriefingDoc}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#D4A017]/40 bg-[#D4A017]/10 px-4 py-2 text-xs font-semibold text-[#D4A017] hover:bg-[#D4A017]/20 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Plus className="h-3.5 w-3.5" />
              Save Briefing Doc to Drive
            </button>
            <button
              type="button"
              disabled={isExportingPdf}
              onClick={onExportPdf}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white hover:bg-white/10 cursor-pointer disabled:opacity-50"
            >
              <FileDown className="h-3.5 w-3.5 text-[#D4A017]" />
              {isExportingPdf ? 'Generating PDF...' : 'Export Briefing PDF'}
            </button>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#050A15] p-5">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-slate-400">
              <FileSpreadsheet className="h-4 w-4 text-[#00FF66]" />
              Google Sheets
            </div>
            <h3 className="mt-2 text-base font-semibold text-white">Generate Formula Model</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              Builds a two-tab workbook with live [Quantity * Value * Period] formulas synced to your Blended Finance settings.
            </p>
          </div>
          <button
            type="button"
            disabled={!accessToken}
            onClick={requestExportFinancialSheet}
            className="mt-4 inline-flex items-center justify-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Plus className="h-3.5 w-3.5" />
            Export Formula Sheet
          </button>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#050A15] p-5">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-slate-400">
              <ClipboardList className="h-4 w-4 text-[#00F5FF]" />
              Google Forms
            </div>
            <h3 className="mt-2 text-base font-semibold text-white">Create Charter Intake Form</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              Provisions a stakeholder verification questionnaire to capture bank escrow mandates and pilot volumes.
            </p>
          </div>
          <button
            type="button"
            disabled={!accessToken}
            onClick={requestCreateStakeholderForm}
            className="mt-4 inline-flex items-center justify-center gap-2 rounded-lg border border-[#00F5FF]/40 bg-[#00F5FF]/10 px-4 py-2 text-xs font-semibold text-[#00F5FF] hover:bg-[#00F5FF]/20 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Plus className="h-3.5 w-3.5" />
            Create Intake Form
          </button>
        </div>
      </div>

      {/* Clinician Registry CSV Importer */}
      <div className="rounded-xl border border-white/10 bg-[#050A15] p-6 space-y-5">
        <div className="flex flex-col gap-3 border-b border-white/10 pb-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#00F5FF]">
              <Users className="h-4 w-4" />
              Clinician Registry CSV Import · Active Records: {clinicianCount}
            </div>
            <h3 className="mt-1 text-base font-semibold text-white">
              Parse &amp; Synchronize Verified Clinician Records
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Upload a local CSV file or import a CSV directly from Google Drive (columns: id, name, spec, ver, sessions, status, advanced).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleDownloadCsvTemplate}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/5 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              CSV Template
            </button>
            <label className="inline-flex items-center gap-1.5 rounded-lg bg-[#00F5FF]/15 border border-[#00F5FF]/40 px-3.5 py-2 text-xs font-semibold text-[#00F5FF] hover:bg-[#00F5FF]/25 cursor-pointer">
              <Upload className="h-3.5 w-3.5" />
              {loadingCsvDrive ? 'Loading...' : 'Upload CSV File'}
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleLocalCsvUpload}
                className="sr-only"
              />
            </label>
            <button
              type="button"
              onClick={onOpenRegistry}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-white hover:bg-white/5 cursor-pointer"
            >
              View Registry
            </button>
          </div>
        </div>

        {csvErrors.length > 0 && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200 space-y-1">
            <div className="font-semibold">Validation Notes ({csvErrors.length})</div>
            {csvErrors.slice(0, 4).map((err, i) => (
              <div key={i} className="font-mono text-[11px]">
                • {err}
              </div>
            ))}
          </div>
        )}

        {csvRecords.length > 0 && (
          <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-xs font-mono text-slate-300">
                Source: <span className="text-white">{csvSourceName}</span> · Parsed{' '}
                <span className="text-emerald-400">{csvRecords.length}</span> of {csvTotalRows} rows
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-lg border border-white/15 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setCsvImportMode('merge')}
                    className={`rounded-md px-2.5 py-1 cursor-pointer ${
                      csvImportMode === 'merge'
                        ? 'bg-white/15 text-white font-medium'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Merge by ID
                  </button>
                  <button
                    type="button"
                    onClick={() => setCsvImportMode('replace')}
                    className={`rounded-md px-2.5 py-1 cursor-pointer ${
                      csvImportMode === 'replace'
                        ? 'bg-red-500/20 text-red-300 font-medium'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Replace Registry
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleApplyCsvToRegistry}
                  className="rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-[#050A15] hover:bg-emerald-400 cursor-pointer"
                >
                  Apply {csvRecords.length} Record(s)
                </button>
              </div>
            </div>

            <div className="max-h-52 overflow-auto rounded-lg border border-white/10">
              <table className="w-full text-left text-xs tabular-nums">
                <thead className="border-b border-white/10 bg-white/5 text-[11px] font-mono uppercase text-slate-400">
                  <tr>
                    <th className="px-3 py-2">ID</th>
                    <th className="px-3 py-2">Name</th>
                    <th className="px-3 py-2">Specialization</th>
                    <th className="px-3 py-2">Verification</th>
                    <th className="px-3 py-2">Sessions</th>
                    <th className="px-3 py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-slate-300">
                  {csvRecords.slice(0, 15).map((rec) => (
                    <tr key={rec.id}>
                      <td className="px-3 py-2 font-mono text-white">{rec.id}</td>
                      <td className="px-3 py-2 text-white">{rec.name}</td>
                      <td className="px-3 py-2">{rec.spec}</td>
                      <td className="px-3 py-2 font-mono text-emerald-300">{rec.ver}</td>
                      <td className="px-3 py-2 font-mono">{rec.sessions.toLocaleString()}</td>
                      <td className="px-3 py-2 font-mono">{rec.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Drive Explorer + Sheets Inspector + Forms Reader */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Google Drive Browser */}
        <div className="rounded-xl border border-white/10 bg-[#050A15] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
              Google Drive Repository
            </h3>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
                <input
                  type="text"
                  value={driveSearch}
                  onChange={(e) => setDriveSearch(e.target.value)}
                  placeholder="Filter Drive files..."
                  className="rounded-lg border border-white/10 bg-white/5 py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-[#D4A017] focus:outline-none"
                />
              </div>
              <button
                type="button"
                disabled={!accessToken || loadingDrive}
                onClick={() => loadDriveFiles(driveSearch)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-slate-200 hover:bg-white/5 cursor-pointer disabled:opacity-40"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingDrive ? 'animate-spin' : ''}`} />
                Sync
              </button>
            </div>
          </div>

          <div className="mt-4 divide-y divide-white/5">
            {!accessToken ? (
              <div className="py-10 text-center text-xs text-slate-500">
                Sign in with Google above to browse your Drive repository.
              </div>
            ) : loadingDrive ? (
              <div className="space-y-3 py-4">
                {[1, 2, 3].map((row) => (
                  <div key={row} className="h-10 animate-pulse rounded-lg bg-white/5" />
                ))}
              </div>
            ) : driveFiles.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500">
                No matching Drive files found. Export a briefing doc or spreadsheet above to populate this list.
              </div>
            ) : (
              driveFiles.map((file) => {
                const isSheet = file.mimeType === 'application/vnd.google-apps.spreadsheet';
                const isForm = file.mimeType === 'application/vnd.google-apps.form';
                const isCsv =
                  file.mimeType === 'text/csv' ||
                  file.name.toLowerCase().endsWith('.csv');
                return (
                  <div
                    key={file.id}
                    className="flex items-center justify-between gap-3 py-3 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium text-white">{file.name}</div>
                      <div className="truncate font-mono text-[11px] text-slate-500">
                        {isSheet ? 'Spreadsheet' : isForm ? 'Google Form' : isCsv ? 'CSV Dataset' : file.mimeType}
                        {file.modifiedTime ? ` · ${file.modifiedTime.slice(0, 10)}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {isCsv && (
                        <button
                          type="button"
                          onClick={() => loadDriveCsv(file.id, file.name)}
                          className="rounded border border-[#00F5FF]/30 px-2 py-1 text-[11px] font-medium text-[#00F5FF] hover:bg-[#00F5FF]/10 cursor-pointer"
                        >
                          Import CSV
                        </button>
                      )}
                      {isSheet && (
                        <button
                          type="button"
                          onClick={() => loadSpreadsheet(file.id)}
                          className="rounded border border-emerald-500/30 px-2 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/10 cursor-pointer"
                        >
                          Inspect
                        </button>
                      )}
                      {isForm && (
                        <button
                          type="button"
                          onClick={() => loadForm(file.id)}
                          className="rounded border border-[#00F5FF]/30 px-2 py-1 text-[11px] font-medium text-[#00F5FF] hover:bg-[#00F5FF]/10 cursor-pointer"
                        >
                          Inspect
                        </button>
                      )}
                      {isSafeHttpsUrl(file.webViewLink) && (
                        <a
                          href={file.webViewLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open ${file.name}`}
                          className="rounded border border-white/10 p-1.5 text-slate-400 hover:text-white"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => requestTrashFile(file)}
                        aria-label={`Trash ${file.name}`}
                        className="rounded border border-white/10 p-1.5 text-slate-400 hover:border-red-500/40 hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Google Sheets & Forms Inspector */}
        <div className="space-y-6">
          {/* Sheets Inspector */}
          <div className="rounded-xl border border-white/10 bg-[#050A15] p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
                Google Sheets Live Inspector
              </h3>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={spreadsheetIdInput}
                  onChange={(e) => setSpreadsheetIdInput(e.target.value)}
                  placeholder="Spreadsheet ID..."
                  className="w-40 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-mono text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={!accessToken || !spreadsheetIdInput.trim() || loadingSheet}
                  onClick={() => loadSpreadsheet(spreadsheetIdInput)}
                  className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/5 cursor-pointer disabled:opacity-40"
                >
                  {loadingSheet ? 'Loading...' : 'Load'}
                </button>
              </div>
            </div>

            {!selectedSpreadsheet ? (
              <div className="py-8 text-center text-xs text-slate-500">
                Select a spreadsheet via Google Picker, inspect one from Drive, or export a new financial model.
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-white">{selectedSpreadsheet.title}</div>
                    <div className="text-[11px] font-mono text-slate-400">
                      Tab: {selectedSpreadsheet.activeSheet}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={requestAppendAuditRow}
                      className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                    >
                      + Append Formula Row
                    </button>
                    {isSafeHttpsUrl(selectedSpreadsheet.spreadsheetUrl) && (
                      <a
                        href={selectedSpreadsheet.spreadsheetUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-white/5"
                      >
                        Open <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>

                {selectedSpreadsheet.sheets.length > 1 && (
                  <div className="flex flex-wrap gap-2">
                    {selectedSpreadsheet.sheets.map((tab) => (
                      <button
                        key={tab.title}
                        type="button"
                        onClick={() => loadSpreadsheet(selectedSpreadsheet.spreadsheetId, tab.title)}
                        className={`rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                          tab.title === selectedSpreadsheet.activeSheet
                            ? 'border-emerald-400/50 bg-emerald-400/10 text-emerald-300'
                            : 'border-white/10 text-slate-400 hover:text-white'
                        }`}
                      >
                        {tab.title}
                      </button>
                    ))}
                  </div>
                )}

                <div className="max-h-56 overflow-auto rounded-lg border border-white/10">
                  <table className="w-full text-left text-xs tabular-nums">
                    <tbody>
                      {selectedSpreadsheet.values.slice(0, 12).map((row, rowIdx) => (
                        <tr
                          key={rowIdx}
                          className={
                            rowIdx === 0
                              ? 'bg-white/10 font-semibold text-white'
                              : 'border-t border-white/5 text-slate-300'
                          }
                        >
                          {row.map((cell, cellIdx) => (
                            <td key={cellIdx} className="whitespace-nowrap px-3 py-2 font-mono text-[11px]">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* Forms Inspector */}
          <div className="rounded-xl border border-white/10 bg-[#050A15] p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
                Google Forms Intake &amp; Responses
              </h3>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={formIdInput}
                  onChange={(e) => setFormIdInput(e.target.value)}
                  placeholder="Form ID..."
                  className="w-40 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-mono text-white placeholder:text-slate-500 focus:border-[#00F5FF] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={!accessToken || !formIdInput.trim() || loadingForm}
                  onClick={() => loadForm(formIdInput)}
                  className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/5 cursor-pointer disabled:opacity-40"
                >
                  {loadingForm ? 'Loading...' : 'Load'}
                </button>
              </div>
            </div>

            {!formDetails ? (
              <div className="py-8 text-center text-xs text-slate-500">
                Create a Charter Intake Form above or select a Google Form from Drive / Picker to read submissions.
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-white">
                      {formDetails.info?.title || 'Untitled Form'}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400">
                      Questions: {formDetails.items?.length || 0} · Responses: {formResponses.length}
                    </div>
                  </div>
                  {isSafeHttpsUrl(formDetails.responderUri) && (
                    <a
                      href={formDetails.responderUri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-[#00F5FF]/30 px-2.5 py-1.5 text-xs font-medium text-[#00F5FF] hover:bg-[#00F5FF]/10"
                    >
                      Responder Link <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>

                {formResponses.length === 0 ? (
                  <div className="rounded-lg border border-white/10 bg-white/[0.02] p-3 text-xs text-slate-400">
                    Form provisioned and ready. No responses submitted yet.
                  </div>
                ) : (
                  <div className="max-h-40 space-y-2 overflow-auto">
                    {formResponses.map((resp, idx) => (
                      <div
                        key={resp.responseId || idx}
                        className="rounded-lg border border-white/10 bg-white/[0.03] p-3 text-xs"
                      >
                        <div className="font-mono text-[11px] text-slate-400">
                          Submission #{idx + 1}
                          {resp.lastSubmittedTime ? ` · ${resp.lastSubmittedTime.slice(0, 16)}` : ''}
                        </div>
                        <div className="mt-1 space-y-1 text-slate-200">
                          {Object.values(resp.answers || {}).map((ans, aIdx) => (
                            <div key={aIdx}>
                              {ans.textAnswers?.answers?.map((t) => t.value).join(', ')}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

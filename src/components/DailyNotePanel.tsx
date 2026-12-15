import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Download, FileText, Save, Trash2 } from 'lucide-react';
import type { AppLanguage, DailyNoteSummary } from '../types/activity';
import {
  extractDateFromNoteId,
  formatDisplayDate,
} from '../utils/activityStats';
import { getIntlLocale, getTranslations } from '../utils/i18n';
import {
  deleteNote,
  fetchNote,
  saveNote,
  triggerTxtDownload,
} from '../services/localStore';

interface DailyNotePanelProps {
  noteId: string;
  notesDir: string;
  language: AppLanguage;
  onNotesUpdated: (notes: DailyNoteSummary[]) => void;
  compact?: boolean;
  focusToken?: number;
}

export function DailyNotePanel({
  noteId,
  notesDir,
  language,
  onNotesUpdated,
  compact = false,
  focusToken = 0,
}: DailyNotePanelProps) {
  const [content, setContent] = useState('');
  const [savedContent, setSavedContent] = useState('');
  const [exists, setExists] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusKind, setStatusKind] = useState<'saved' | 'deleted' | null>(null);
  const [errorKind, setErrorKind] = useState<'load' | 'save' | 'delete' | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const activeNoteIdRef = useRef(noteId);
  activeNoteIdRef.current = noteId;
  const onNotesUpdatedRef = useRef(onNotesUpdated);
  onNotesUpdatedRef.current = onNotesUpdated;
  const committedNoteIdRef = useRef(noteId);
  const latestRef = useRef({
    noteId,
    content,
    savedContent,
    loading,
    saving,
  });

  const t = getTranslations(language).notePanel;
  const locale = getIntlLocale(language);
  const dateKey = extractDateFromNoteId(noteId);
  const filename = `${noteId}.txt`;

  useEffect(() => {
    let active = true;
    setLoading(true);
    setSaving(false);
    setContent('');
    setSavedContent('');
    setExists(false);
    setUpdatedAt(null);
    setStatusKind(null);
    setErrorKind(null);

    fetchNote(noteId)
      .then((doc) => {
        if (!active) return;
        setContent(doc.content);
        setSavedContent(doc.content);
        setExists(doc.exists);
        setUpdatedAt(doc.updatedAt);
      })
      .catch(() => {
        if (!active) return;
        setErrorKind('load');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [noteId]);

  useEffect(() => {
    const isNoteSwitching = committedNoteIdRef.current !== noteId;
    committedNoteIdRef.current = noteId;
    latestRef.current = {
      noteId,
      content,
      savedContent,
      loading: isNoteSwitching ? true : loading,
      saving: isNoteSwitching ? false : saving,
    };
  });

  useEffect(() => {
    return () => {
      const {
        noteId: capturedId,
        content: capturedContent,
        savedContent: capturedSavedContent,
        loading: capturedLoading,
      } = latestRef.current;
      if (capturedContent !== capturedSavedContent && !capturedLoading) {
        void saveNote(capturedId, capturedContent)
          .then((res) => onNotesUpdatedRef.current(res.notes))
          .catch(() => {});
      }
    };
  }, [noteId]);

  useEffect(() => {
    if (!loading && focusToken > 0 && textareaRef.current) {
      textareaRef.current.focus();
      const len = textareaRef.current.value.length;
      textareaRef.current.setSelectionRange(len, len);
    }
  }, [loading, focusToken]);

  const isDirty = content !== savedContent;
  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;

  const handleSave = useCallback(async () => {
    if (loading || saving) return;
    const targetId = noteId;
    setSaving(true);
    setErrorKind(null);
    try {
      const result = await saveNote(targetId, content);
      onNotesUpdatedRef.current(result.notes);
      if (activeNoteIdRef.current === targetId) {
        setSavedContent(result.note.content);
        setExists(result.note.exists);
        setUpdatedAt(result.note.updatedAt);
        setStatusKind('saved');
      }
    } catch {
      if (activeNoteIdRef.current === targetId) {
        setErrorKind('save');
      }
    } finally {
      if (activeNoteIdRef.current === targetId) {
        setSaving(false);
      }
    }
  }, [noteId, content, loading, saving]);

  useEffect(() => {
    if (!isDirty || loading || saving) return;
    const timer = window.setTimeout(() => {
      void handleSave();
    }, 1200);
    return () => {
      window.clearTimeout(timer);
    };
  }, [isDirty, loading, saving, handleSave]);

  const handleDelete = async () => {
    if (!exists || loading || saving) return;
    const targetId = noteId;
    setSaving(true);
    setErrorKind(null);
    try {
      const result = await deleteNote(targetId);
      onNotesUpdatedRef.current(result.notes);
      if (activeNoteIdRef.current === targetId) {
        setContent('');
        setSavedContent('');
        setExists(false);
        setUpdatedAt(null);
        setStatusKind('deleted');
      }
    } catch {
      if (activeNoteIdRef.current === targetId) {
        setErrorKind('delete');
      }
    } finally {
      if (activeNoteIdRef.current === targetId) {
        setSaving(false);
      }
    }
  };

  const handleExport = () => {
    triggerTxtDownload(filename, content);
  };

  const formattedUpdatedAt = updatedAt
    ? new Date(updatedAt).toLocaleTimeString(locale, {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  const statusMessage =
    statusKind === 'saved'
      ? t.savedStatus(filename)
      : statusKind === 'deleted'
        ? t.deletedStatus(filename)
        : null;

  const errorMessage =
    errorKind === 'load'
      ? t.loadError
      : errorKind === 'save'
        ? t.saveError
        : errorKind === 'delete'
          ? t.deleteError
          : null;

  return (
    <div className="flex flex-col h-full rounded-xl bg-[#212121] border border-[#2f2f2f] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3.5 border-b border-[#2b2b2b]">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#28c244] shrink-0" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[#f2f2f2] truncate">
              {t.titlePrefix} {formatDisplayDate(dateKey, language)}
            </h3>
          </div>
          <p className="mt-1 text-xs text-[#8c8c8c] font-mono truncate">
            {filename}
            {exists ? ` · ${t.savedLocally}` : ` · ${t.notCreated}`}
            {formattedUpdatedAt ? ` · ${t.updatedAt} ${formattedUpdatedAt}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExport}
            disabled={!content.trim()}
            aria-label={t.downloadAria(filename)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#2a2a2a] text-[#d4d4d4] border border-[#383838] hover:bg-[#323232] hover:text-[#f2f2f2] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            {t.downloadBtn}
          </button>

          {exists && (
            <button
              type="button"
              onClick={handleDelete}
              disabled={saving}
              aria-label={t.deleteAria(filename)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[#2a2a2a] text-[#a3a3a3] border border-[#383838] hover:text-[#f87171] hover:border-[#7f1d1d] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">{t.deleteBtn}</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 flex flex-col mt-3.5">
        <label htmlFor={`daily-note-textarea-${noteId}`} className="sr-only">
          {t.textareaAria(filename)}
        </label>
        {loading ? (
          <div className="flex-1 min-h-[200px] rounded-lg bg-[#1a1a1a] border border-[#2d2d2d] p-4 animate-pulse">
            <div className="h-3.5 bg-[#2a2a2a] rounded w-1/3 mb-3" />
            <div className="h-3 bg-[#262626] rounded w-5/6 mb-2" />
            <div className="h-3 bg-[#262626] rounded w-2/3" />
          </div>
        ) : (
          <textarea
            ref={textareaRef}
            id={`daily-note-textarea-${noteId}`}
            value={content}
            onChange={(e) => {
              setContent(e.target.value);
              if (statusKind) setStatusKind(null);
            }}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
                e.preventDefault();
                void handleSave();
              }
            }}
            placeholder={t.placeholder(filename)}
            rows={compact ? 8 : 14}
            className="flex-1 w-full min-h-[190px] resize-y rounded-lg bg-[#181818] border border-[#2f2f2f] p-3.5 text-sm leading-relaxed text-[#f2f2f2] placeholder:text-[#666666] font-mono focus:outline-none focus:border-[#28c244] transition-colors"
          />
        )}
      </div>

      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-[#8c8c8c] flex flex-wrap items-center gap-2 tabular-nums">
          <span>
            {wordCount} {t.wordsUnit}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {content.length} {t.charsUnit}
          </span>
          <span aria-hidden="true" className="hidden sm:inline">
            ·
          </span>
          <span className="hidden sm:inline font-mono text-[#737373] truncate max-w-[240px]">
            {notesDir}/{filename}
          </span>
        </div>

        <div className="flex items-center gap-3">
          {errorMessage && (
            <span className="text-xs text-[#f87171]" role="alert">
              {errorMessage}
            </span>
          )}
          {statusMessage && !isDirty && (
            <span className="inline-flex items-center gap-1 text-xs text-[#28c244]">
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              {statusMessage}
            </span>
          )}
          {isDirty && (
            <span className="text-xs text-[#d97706]">{t.unsavedChanges}</span>
          )}
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving || loading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#28c244] text-[#07190b] hover:bg-[#32d450] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            {saving ? t.saving : t.saveBtn}
          </button>
        </div>
      </div>
    </div>
  );
}

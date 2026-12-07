import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ChevronDown, Plus } from 'lucide-react';
import { api } from '../../services/api';

export const TEMPLATE_TYPES = [
  'Incident Description / Comments',
  'Infection Log Report Comments',
  'Follow-Up',
  'Communication Note',
  'Physician Order',
  'Episode Comments',
  'Patient Admission / Intake',
  'Hospitalization / Transfer Note',
  'Compose Message',
  'General (All Sections)',
] as const;

export type TemplateType = (typeof TEMPLATE_TYPES)[number];

export interface AgencyTemplateRecord {
  id: string;
  name: string;
  text: string;
  templateType: TemplateType;
  created: string;
  modified: string;
}

export function normalizeTemplateNewlines(val: string): string {
  return String(val || '').replace(/\r\n/g, '\n').trim();
}

export function parseAgencyTemplateRecord(record: any): AgencyTemplateRecord {
  let rawData: Record<string, any> = {};
  if (record?.data) {
    if (typeof record.data === 'string') {
      try {
        rawData = JSON.parse(record.data) || {};
      } catch {
        rawData = {};
      }
    } else if (typeof record.data === 'object') {
      rawData = record.data;
    }
  }

  const rawText =
    typeof rawData.text === 'string'
      ? rawData.text
      : typeof rawData.templateText === 'string'
      ? rawData.templateText
      : typeof rawData.content === 'string'
      ? rawData.content
      : '';

  const rawType = typeof rawData.templateType === 'string' ? rawData.templateType.trim() : '';
  const resolvedType: TemplateType = (TEMPLATE_TYPES as readonly string[]).includes(rawType)
    ? (rawType as TemplateType)
    : 'General (All Sections)';

  return {
    id: String(record.id),
    name: String(record.name || '').trim(),
    text: rawText,
    templateType: resolvedType,
    created: record.createdAt ? new Date(record.createdAt).toLocaleDateString('en-US') : '',
    modified: record.updatedAt ? new Date(record.updatedAt).toLocaleDateString('en-US') : '',
  };
}

export function matchesTemplateSection(recordType: TemplateType, targetType: TemplateType): boolean {
  if (targetType === 'General (All Sections)') return true;
  return recordType === targetType || recordType === 'General (All Sections)';
}

export function useAgencyTemplates(sectionType?: TemplateType) {
  const [templates, setTemplates] = useState<AgencyTemplateRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  const reload = useCallback(async () => {
    try {
      setLoading(true);
      const records = await api.getAgencyCatalogRecords('template');
      const parsed = (Array.isArray(records) ? records : []).map(parseAgencyTemplateRecord);
      setTemplates(
        sectionType ? parsed.filter((t) => matchesTemplateSection(t.templateType, sectionType)) : parsed
      );
    } catch (err) {
      console.error('Failed to load agency templates:', err);
      setTemplates([]);
    } finally {
      setLoading(false);
    }
  }, [sectionType]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { templates, loading, reload };
}

interface AgencyTemplateSelectorProps {
  templateType: TemplateType;
  value: string;
  onChange: (nextValue: string) => void;
  selectedIds: string[];
  onSelectedIdsChange: (nextIds: string[]) => void;
  onAddTemplate?: (templateType: TemplateType) => void;
  placeholder?: string;
}

export const AgencyTemplateSelector: React.FC<AgencyTemplateSelectorProps> = ({
  templateType,
  value,
  onChange,
  selectedIds,
  onSelectedIdsChange,
  onAddTemplate,
  placeholder = 'Insert Template...',
}) => {
  const { templates } = useAgencyTemplates(templateType);
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleToggleTemplate = (tmpl: AgencyTemplateRecord) => {
    const isChecked = selectedIds.includes(tmpl.id);
    const body = normalizeTemplateNewlines(tmpl.text) || normalizeTemplateNewlines(tmpl.name);
    const currentNormalized = normalizeTemplateNewlines(value);

    if (isChecked) {
      const nextIds = selectedIds.filter((id) => id !== tmpl.id);
      onSelectedIdsChange(nextIds);
      if (!body) return;

      // Remove exact block cleanly while preserving any user-typed text
      const blocks = currentNormalized ? currentNormalized.split(/\n{2,}/) : [];
      let removedOnce = false;
      const remainingBlocks = blocks.filter((b) => {
        if (!removedOnce && normalizeTemplateNewlines(b) === body) {
          removedOnce = true;
          return false;
        }
        return true;
      });

      if (removedOnce) {
        onChange(remainingBlocks.join('\n\n'));
      } else {
        const idx = currentNormalized.indexOf(body);
        if (idx >= 0) {
          const updated = (
            currentNormalized.slice(0, idx) + currentNormalized.slice(idx + body.length)
          )
            .replace(/\n{3,}/g, '\n\n')
            .trim();
          onChange(updated);
        }
      }
    } else {
      const nextIds = [...selectedIds, tmpl.id];
      onSelectedIdsChange(nextIds);
      if (!body) return;

      const updated = currentNormalized ? `${currentNormalized}\n\n${body}` : body;
      onChange(updated);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div ref={dropdownRef} className="relative">
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className="inline-flex items-center gap-2 rounded-xl border border-pearl-200 bg-pearl-50 px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none transition hover:border-rose-300 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-white cursor-pointer"
        >
          <span>
            {selectedIds.length > 0 ? `Templates (${selectedIds.length} selected)` : placeholder}
          </span>
          <ChevronDown size={14} className="text-slate-400" />
        </button>

        {isOpen && (
          <div className="absolute right-0 top-10 z-30 w-80 rounded-2xl border border-pearl-200 bg-white p-2 shadow-xl dark:border-charcoal-700 dark:bg-charcoal-850 space-y-1">
            <div className="px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-slate-400 border-b border-pearl-100 dark:border-charcoal-750">
              {templateType} Templates
            </div>
            {templates.length > 0 ? (
              <div className="max-h-60 overflow-y-auto space-y-1 pt-1">
                {templates.map((tmpl) => {
                  const isChecked = selectedIds.includes(tmpl.id);
                  return (
                    <label
                      key={tmpl.id}
                      className="flex items-start gap-2.5 rounded-xl px-2.5 py-2 text-xs transition hover:bg-rose-50/70 dark:hover:bg-charcoal-800 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => handleToggleTemplate(tmpl)}
                        className="mt-0.5 accent-rose-600 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-slate-800 dark:text-slate-100 truncate">
                          {tmpl.name}
                        </div>
                        {tmpl.text && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                            {tmpl.text}
                          </div>
                        )}
                      </div>
                    </label>
                  );
                })}
              </div>
            ) : (
              <div className="p-3 text-center text-xs text-slate-500 dark:text-slate-400">
                No <strong>{templateType}</strong> templates added yet in View &rarr; List &rarr; Templates.
              </div>
            )}
          </div>
        )}
      </div>

      {onAddTemplate && (
        <button
          type="button"
          onClick={() => onAddTemplate(templateType)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white shadow-2xs hover:bg-rose-700 transition cursor-pointer"
        >
          <Plus size={13} />
          <span>Add Template</span>
        </button>
      )}
    </div>
  );
};

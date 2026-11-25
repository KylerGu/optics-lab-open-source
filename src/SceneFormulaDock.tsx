import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Calculator, ChevronDown, Eye, Sigma } from 'lucide-react';
import { renderToString } from 'katex';
import 'katex/dist/katex.min.css';
import './scene-formula-dock.css';

export interface LiveFormulaQuantity {
  key: string;
  symbolLatex?: string;
  symbolText?: string;
  label: string;
  valueText: string;
  unit?: string;
  meaning: string;
  color?: string;
  isOutput?: boolean;
  diagramLinked?: boolean;
  diagramActive?: boolean;
  onToggleDiagram?: () => void;
}

export interface LiveFormulaTopic {
  id: string;
  title: string;
  shortSymbol?: string;
  question?: string;
  meaning: string;
  relationsLatex: string[];
  liveLatex?: string | null;
  liveNote?: string;
  quantities: LiveFormulaQuantity[];
  extraContent?: ReactNode;
}

export interface SceneFormulaDockProps {
  ariaLabel: string;
  topics: LiveFormulaTopic[];
  selectedId: string;
  onSelect: (id: string) => void;
  focusedQuantityKey?: string | null;
  onClose: () => void;
  onOpenQuickPalette?: () => void;
  quickPaletteLabel?: string;
  headerExtra?: ReactNode;
}

function KatexDisplay({ latex }: { latex: string }) {
  const html = useMemo(() => {
    try {
      return renderToString(latex, { displayMode: true, throwOnError: false, trust: false });
    } catch {
      return latex;
    }
  }, [latex]);
  return <span className="fk-typeset" dangerouslySetInnerHTML={{ __html: html }} />;
}

function KatexInline({ latex }: { latex: string }) {
  const html = useMemo(() => {
    try {
      return renderToString(latex, { displayMode: false, throwOnError: false, trust: false });
    } catch {
      return latex;
    }
  }, [latex]);
  return <span dangerouslySetInnerHTML={{ __html: html }} />;
}

export default function SceneFormulaDock({
  ariaLabel,
  topics,
  selectedId,
  onSelect,
  focusedQuantityKey,
  onClose,
  onOpenQuickPalette,
  quickPaletteLabel = '公式速查 / 反算 ↗',
  headerExtra,
}: SceneFormulaDockProps) {
  const activeTopic = topics.find(t => t.id === selectedId) ?? topics[0];
  const bodyRef = useRef<HTMLDivElement>(null);

  // Track which quantity chip is currently pinned for its 1-line meaning explanation
  const [pinnedKey, setPinnedKey] = useState<string | null>(focusedQuantityKey ?? null);

  useEffect(() => {
    if (focusedQuantityKey && activeTopic?.quantities.some(q => q.key === focusedQuantityKey)) {
      setPinnedKey(focusedQuantityKey);
    }
  }, [focusedQuantityKey, activeTopic?.id]);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [activeTopic?.id]);

  // Detect live numeric changes to pulse only the chips that just updated
  const prevValuesRef = useRef<Record<string, string>>({});
  const [updatedKeys, setUpdatedKeys] = useState<ReadonlySet<string>>(() => new Set());
  const updateTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!activeTopic) return;
    const prev = prevValuesRef.current;
    const changed = new Set<string>();
    const nextMap: Record<string, string> = {};
    for (const q of activeTopic.quantities) {
      const id = `${activeTopic.id}:${q.key}`;
      nextMap[id] = q.valueText;
      if (prev[id] !== undefined && prev[id] !== q.valueText) {
        changed.add(q.key);
      }
    }
    prevValuesRef.current = nextMap;
    if (changed.size > 0) {
      setUpdatedKeys(changed);
      if (updateTimerRef.current !== null) window.clearTimeout(updateTimerRef.current);
      updateTimerRef.current = window.setTimeout(() => {
        setUpdatedKeys(new Set());
        updateTimerRef.current = null;
      }, 680);
    }
  }, [activeTopic]);

  useEffect(() => () => {
    if (updateTimerRef.current !== null) window.clearTimeout(updateTimerRef.current);
  }, []);

  if (!activeTopic) return null;

  const pinnedQuantity =
    activeTopic.quantities.find(q => q.key === pinnedKey) ??
    activeTopic.quantities.find(q => q.isOutput) ??
    activeTopic.quantities[0] ??
    null;

  return (
    <section
      className="sf-dock"
      role="region"
      aria-label={ariaLabel}
      onKeyDown={event => {
        if (event.key === 'Escape') {
          event.stopPropagation();
          onClose();
        }
      }}
    >
      <header className="sf-dock-header">
        <div className="sf-dock-left">
          <div className="sf-dock-brand">
            <Sigma size={15} aria-hidden="true" />
            <span>实时公式</span>
          </div>
          <nav className="sf-tabs" role="tablist" aria-label="当前场景公式">
            {topics.map(topic => (
              <button
                key={topic.id}
                type="button"
                role="tab"
                aria-selected={topic.id === activeTopic.id}
                className={`sf-tab${topic.id === activeTopic.id ? ' active' : ''}`}
                onClick={() => onSelect(topic.id)}
              >
                <span>{topic.title}</span>
                {topic.shortSymbol && <span className="sf-tab-sym">{topic.shortSymbol}</span>}
              </button>
            ))}
          </nav>
        </div>
        <div className="sf-dock-actions">
          {headerExtra}
          {onOpenQuickPalette && (
            <button
              type="button"
              className="sf-quick-link"
              title="在公式速查中反向求解未知量或查看完整适用条件与实际应用"
              onClick={onOpenQuickPalette}
            >
              <Calculator size={13} aria-hidden="true" />
              <span>{quickPaletteLabel}</span>
            </button>
          )}
          <button
            type="button"
            className="icon-button"
            aria-label="收起实时公式"
            title="收起实时公式 (Esc)"
            onClick={onClose}
          >
            <ChevronDown size={18} />
          </button>
        </div>
      </header>

      <div className="sf-dock-body" ref={bodyRef} data-navigation-scroll="scene-formula-dock">
        <div className="sf-equation-col">
          <div className="sf-meaning-row">
            {activeTopic.question && <span className="sf-question">{activeTopic.question}</span>}
            <p className="sf-meaning">{activeTopic.meaning}</p>
          </div>
          <div className="sf-cards-row">
            <div className="sf-formula-box">
              <div className="sf-box-label">
                <span>原理公式</span>
              </div>
              <div className="sf-katex-wrap">
                {activeTopic.relationsLatex.map((latex, index) => (
                  <KatexDisplay key={index} latex={latex} />
                ))}
              </div>
            </div>
            {activeTopic.liveLatex && (
              <div className="sf-live-box" data-testid="live-formula-substitution">
                <div className="sf-box-label">
                  <span>当前场景代入</span>
                </div>
                <div className="sf-katex-wrap">
                  <KatexDisplay latex={activeTopic.liveLatex} />
                </div>
                {activeTopic.liveNote && <p className="sf-live-note">{activeTopic.liveNote}</p>}
              </div>
            )}
          </div>
          {activeTopic.extraContent}
        </div>

        <div className="sf-quantities-col">
          <div className="sf-quantities-heading">
            <h3>物理量与当前值</h3>
          </div>
          <div className="sf-chips-grid">
            {activeTopic.quantities.map(q => {
              const isFocused = pinnedQuantity?.key === q.key;
              const isUpdated = updatedKeys.has(q.key);
              return (
                <button
                  key={q.key}
                  type="button"
                  className={`sf-qchip${isFocused ? ' is-focused' : ''}${q.diagramActive ? ' is-diagram-active' : ''}${isUpdated ? ' is-updated' : ''}`}
                  style={q.color ? ({ '--chip-color': q.color } as CSSProperties) : undefined}
                  aria-pressed={q.diagramLinked ? !!q.diagramActive : isFocused}
                  onClick={() => {
                    setPinnedKey(q.key);
                    q.onToggleDiagram?.();
                  }}
                >
                  <div className="sf-qchip-top">
                    <span className="sf-qchip-name">
                      <span className="sf-qchip-sym">
                        {q.symbolLatex ? <KatexInline latex={q.symbolLatex} /> : q.symbolText}
                      </span>
                      <span>{q.label}</span>
                    </span>
                  </div>
                  <div className="sf-qchip-bottom">
                    <div className="sf-qchip-value">
                      {q.valueText}
                      {q.unit && q.unit !== '无量纲' && <small>{q.unit}</small>}
                    </div>
                    {q.diagramLinked && (
                      <span
                        className={`sf-qchip-eye${q.diagramActive ? ' is-on' : ''}`}
                        title={q.diagramActive ? '已在图中显示，点击隐藏' : '点击在图中显示'}
                        aria-hidden="true"
                      >
                        <Eye size={13} />
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
          {pinnedQuantity && (
            <div
              className="sf-qmeaning"
              style={pinnedQuantity.color ? ({ '--chip-color': pinnedQuantity.color } as CSSProperties) : undefined}
            >
              <strong>
                {pinnedQuantity.label}
                {pinnedQuantity.symbolText ? ` ${pinnedQuantity.symbolText}` : ''}：
              </strong>
              <span>{pinnedQuantity.meaning}</span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

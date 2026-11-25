import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Calculator, ChevronDown, ChevronRight, Sigma, X } from 'lucide-react';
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

  // Plan B: Live numerical substitution is collapsed by default so the hero formula & physical meaning own the spotlight
  const [showLive, setShowLive] = useState(false);
  // Optional on-demand symbol meaning (only shown when user clicks a symbol pill)
  const [inspectedKey, setInspectedKey] = useState<string | null>(null);

  useEffect(() => {
    if (focusedQuantityKey && activeTopic?.quantities.some(q => q.key === focusedQuantityKey)) {
      setInspectedKey(null);
    }
  }, [focusedQuantityKey, activeTopic?.id]);

  useEffect(() => {
    setInspectedKey(null);
    bodyRef.current?.scrollTo({ top: 0 });
  }, [activeTopic?.id]);

  if (!activeTopic) return null;

  const primaryOutput =
    activeTopic.quantities.find(q => q.isOutput) ??
    activeTopic.quantities[0] ??
    null;

  const inspectedQuantity = inspectedKey
    ? activeTopic.quantities.find(q => q.key === inspectedKey) ?? null
    : null;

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
        <div className="sf-hero-row">
          <div className="sf-hero-formula" aria-label="核心公式">
            <div className="sf-katex-wrap">
              {activeTopic.relationsLatex.map((latex, index) => (
                <KatexDisplay key={index} latex={latex} />
              ))}
            </div>
          </div>

          <div className="sf-hero-context">
            <p className="sf-meaning">{activeTopic.meaning}</p>

            <div className="sf-sub-controls">
              <div className="sf-symbol-strip" aria-label="公式符号">
                {activeTopic.quantities.map(q => {
                  const isOpen = inspectedQuantity?.key === q.key;
                  return (
                    <button
                      key={q.key}
                      type="button"
                      className={`sf-sym-pill${isOpen ? ' is-open' : ''}${q.diagramActive ? ' is-diagram-active' : ''}`}
                      style={q.color ? ({ '--chip-color': q.color } as CSSProperties) : undefined}
                      aria-pressed={isOpen}
                      title={`点击查看 ${q.label} 释义${q.diagramLinked ? '并切换图中标注' : ''}`}
                      onClick={() => {
                        setInspectedKey(prev => (prev === q.key ? null : q.key));
                        q.onToggleDiagram?.();
                      }}
                    >
                      <span className="sf-sym-pill-math">
                        {q.symbolLatex ? <KatexInline latex={q.symbolLatex} /> : q.symbolText}
                      </span>
                      <span className="sf-sym-pill-label">{q.label}</span>
                    </button>
                  );
                })}
              </div>

              {activeTopic.liveLatex && (
                <button
                  type="button"
                  className={`sf-live-toggle${showLive ? ' is-open' : ''}`}
                  aria-expanded={showLive}
                  onClick={() => setShowLive(v => !v)}
                >
                  {showLive ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  <span>当前代入</span>
                  {primaryOutput && !showLive && (
                    <strong className="sf-live-preview-val">
                      {primaryOutput.valueText}
                      {primaryOutput.unit && primaryOutput.unit !== '无量纲' ? ` ${primaryOutput.unit}` : ''}
                    </strong>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>

        {inspectedQuantity && (
          <div
            className="sf-qmeaning"
            style={inspectedQuantity.color ? ({ '--chip-color': inspectedQuantity.color } as CSSProperties) : undefined}
          >
            <strong>
              {inspectedQuantity.label}
              {inspectedQuantity.symbolText ? ` ${inspectedQuantity.symbolText}` : ''}
            </strong>
            <span className="sf-qmeaning-val">
              = {inspectedQuantity.valueText}
              {inspectedQuantity.unit && inspectedQuantity.unit !== '无量纲' ? ` ${inspectedQuantity.unit}` : ''}
            </span>
            <span className="sf-qmeaning-desc">{inspectedQuantity.meaning}</span>
            <button
              type="button"
              className="sf-qmeaning-close"
              aria-label="关闭符号释义"
              onClick={() => setInspectedKey(null)}
            >
              <X size={13} />
            </button>
          </div>
        )}

        {showLive && activeTopic.liveLatex && (
          <div className="sf-live-drawer" data-testid="live-formula-substitution">
            <div className="sf-katex-wrap">
              <KatexDisplay latex={activeTopic.liveLatex} />
            </div>
            {activeTopic.liveNote && <p className="sf-live-note">{activeTopic.liveNote}</p>}
          </div>
        )}

        {activeTopic.extraContent}
      </div>
    </section>
  );
}

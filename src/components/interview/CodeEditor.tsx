import React, { useRef } from 'react';

interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  language: string;
  onRunShortcut?: () => void;
  disabled?: boolean;
}

const CodeEditor: React.FC<CodeEditorProps> = ({
  value,
  onChange,
  language,
  onRunShortcut,
  disabled = false,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const lines = value.split('\n');

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && onRunShortcut) {
      e.preventDefault();
      onRunShortcut();
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const indent = language === 'python' ? '    ' : '  ';
      const next = value.substring(0, start) + indent + value.substring(end);
      onChange(next);
      requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = textareaRef.current.selectionEnd = start + indent.length;
        }
      });
    }
  };

  return (
    <div className="flex h-full min-h-[340px] rounded-lg border bg-slate-950 text-slate-100 font-mono text-sm overflow-hidden">
      {/* Line number gutter */}
      <div
        aria-hidden="true"
        className="select-none bg-slate-900/90 text-slate-500 text-right py-3 px-2.5 border-r border-slate-800 leading-6 text-xs min-w-[44px] overflow-hidden"
      >
        {lines.map((_, idx) => (
          <div key={idx}>{idx + 1}</div>
        ))}
      </div>

      {/* Editable code surface */}
      <textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        aria-label={`${language} code editor`}
        className="flex-1 bg-transparent text-slate-100 p-3 leading-6 resize-none focus:outline-none overflow-auto w-full"
      />
    </div>
  );
};

export default CodeEditor;

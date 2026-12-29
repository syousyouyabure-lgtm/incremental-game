import { useState } from 'react';
import { RESOURCE_META } from '../game/config.ts';
import { formatMinutes, formatNumber, formatSecondsShort } from '../game/format.ts';
import type { OfflineReport, ResourceId } from '../game/types.ts';

interface OfflineModalProps {
  report: OfflineReport;
  onClose: () => void;
}

export function OfflineModal({ report, onClose }: OfflineModalProps) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <h3 className="modal-title">おかえりなさい！</h3>
        <p style={{ margin: 0, fontSize: '12.5px', color: 'var(--ink-soft)' }}>
          不在時間 {formatSecondsShort(report.elapsedSeconds)} のうち、
          <strong>{formatSecondsShort(report.appliedSeconds)}</strong>
          （上限 {formatMinutes(report.capMinutes)}）の生産が行われました。
        </p>
        <div className="card-list">
          {(Object.entries(report.gains) as [ResourceId, number][]).map(([id, amt]) => (
            <div key={id} className="pixel-card" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <img src={RESOURCE_META[id].icon} alt={RESOURCE_META[id].name} className="pixel" style={{ width: '24px', height: '24px' }} />
              <span style={{ fontWeight: 700 }}>{RESOURCE_META[id].name}</span>
              <span style={{ marginLeft: 'auto', fontFamily: 'var(--font-pixel)', fontSize: '15px' }}>
                +{formatNumber(amt)}
              </span>
            </div>
          ))}
        </div>
        <button type="button" className="btn btn-green" onClick={onClose}>
          受け取る
        </button>
      </div>
    </div>
  );
}

interface SettingsModalProps {
  exportText: string;
  bgmEnabled: boolean;
  bgmVolume: number;
  sfxEnabled: boolean;
  onToggleBgm: () => void;
  onChangeBgmVolume: (vol: number) => void;
  onToggleSfx: () => void;
  onClose: () => void;
  onManualSave: () => void;
  onImport: (encoded: string) => boolean;
  onReset: () => void;
}

export function SettingsModal({
  exportText,
  bgmEnabled,
  bgmVolume,
  sfxEnabled,
  onToggleBgm,
  onChangeBgmVolume,
  onToggleSfx,
  onClose,
  onManualSave,
  onImport,
  onReset,
}: SettingsModalProps) {
  const [importInput, setImportInput] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(exportText);
      setStatusMsg('セーブ文字列をコピーしました！');
    } catch {
      setStatusMsg('下の欄から選択してコピーしてください。');
    }
  };

  const handleImport = () => {
    const ok = onImport(importInput);
    if (ok) {
      setStatusMsg('セーブデータを読み込みました！');
      setImportInput('');
    } else {
      setStatusMsg('読み込みに失敗しました。文字列を確認してください。');
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" id="settings-modal" onClick={(e) => e.stopPropagation()}>
        <h3 className="modal-title">
          <span>設定・セーブ管理</span>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            ×
          </button>
        </h3>

        <div className="sound-settings-box">
          <div className="sound-settings-heading">サウンド設定</div>
          <div className="sound-toggle-row">
            <button
              type="button"
              id="bgm-toggle-btn"
              className={`btn btn-sm${bgmEnabled ? ' btn-green' : ''}`}
              style={{ flex: 1 }}
              onClick={onToggleBgm}
            >
              🎵 BGM: {bgmEnabled ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              id="sfx-toggle-btn"
              className={`btn btn-sm${sfxEnabled ? ' btn-green' : ''}`}
              style={{ flex: 1 }}
              onClick={onToggleSfx}
            >
              🔔 効果音: {sfxEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
          <label className="sound-volume-row" htmlFor="bgm-volume-slider">
            <span>BGM音量: {Math.round(bgmVolume * 100)}%</span>
            <input
              id="bgm-volume-slider"
              type="range"
              min={0}
              max={100}
              value={Math.round(bgmVolume * 100)}
              onChange={(e) => onChangeBgmVolume(Number(e.currentTarget.value) / 100)}
            />
          </label>
        </div>

        <button type="button" className="btn btn-green" onClick={onManualSave}>
          今すぐセーブ
        </button>

        <div>
          <div style={{ fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>
            書き出し（バックアップ文字列）
          </div>
          <textarea
            readOnly
            className="save-textarea"
            value={exportText}
            onFocus={(e) => e.currentTarget.select()}
          />
          <button type="button" className="btn btn-sm" style={{ marginTop: '4px' }} onClick={handleCopy}>
            コピー
          </button>
        </div>

        <div>
          <div style={{ fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>
            読み込み（文字列を貼り付け）
          </div>
          <textarea
            id="import-save-input"
            className="save-textarea"
            placeholder="セーブ文字列をここに貼り付け..."
            value={importInput}
            onChange={(e) => setImportInput(e.target.value)}
          />
          <button
            type="button"
            id="import-save-btn"
            className="btn btn-sm btn-blue"
            style={{ marginTop: '4px' }}
            onClick={handleImport}
          >
            読み込む
          </button>
        </div>

        {statusMsg && (
          <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--orange-dark)' }}>
            {statusMsg}
          </div>
        )}

        <hr style={{ width: '100%', border: 'none', borderTop: '2px dashed #c4a982', margin: '4px 0' }} />

        {!confirmReset ? (
          <button type="button" className="btn btn-sm btn-danger" onClick={() => setConfirmReset(true)}>
            データを初期化
          </button>
        ) : (
          <div style={{ display: 'flex', gap: '6px' }}>
            <button
              type="button"
              id="confirm-reset-btn"
              className="btn btn-sm btn-danger"
              style={{ flex: 1 }}
              onClick={() => {
                onReset();
                setConfirmReset(false);
                onClose();
              }}
            >
              本当に最初からやり直す
            </button>
            <button type="button" className="btn btn-sm" onClick={() => setConfirmReset(false)}>
              キャンセル
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

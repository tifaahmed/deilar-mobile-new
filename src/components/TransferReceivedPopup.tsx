import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Gift } from 'lucide-react';
import { listTransfers, type Transfer } from '../api/transfers';
import { useIsAr } from '../context/LanguageContext';
import { navigate } from '../router';
import { refreshLoyalty } from '../utils/quizStore';
import { useQuizPlaying } from '../utils/quizPlaying';
import { useSession } from '../utils/session';
import { usePopupHash } from '../utils/popupHash';

/** Fired by the push plugin when a notification arrives while the app is open: look for the transfer right away. */
export const PUSH_RECEIVED_EVENT = 'deilar:push-received';

const POLL_MS = 15_000;
const seenKey = (who: string) => `deilar_transfers_seen_v1:${who}`;

const readSeen = (who: string): number[] | null => {
  try {
    const raw = localStorage.getItem(seenKey(who));
    return raw ? (JSON.parse(raw) as number[]) : null;
  } catch {
    return null;
  }
};
const writeSeen = (who: string, ids: number[]) => {
  try {
    localStorage.setItem(seenKey(who), JSON.stringify(ids.slice(-200)));
  } catch {
    /* storage unavailable: the pop-up may show once more */
  }
};

/**
 * «وصلتك نقاط»: when points (or wallet money) sent by another member land in the signed-in member's balance, a pop-up tells them
 * and leads to the sharing page. It looks again every 15 s while the app is open and whenever the app comes back or a push arrives,
 * so it appears by itself even if the app was already open; a transfer that arrived while the app was closed shows on the next open.
 * The first look on a phone only records what is already there (old transfers never pop up).
 */
export const TransferReceivedPopup: React.FC = () => {
  const isAr = useIsAr();
  const session = useSession();
  const playing = useQuizPlaying();
  const who = session.phone ?? session.token ?? '';
  const [fresh, setFresh] = useState<Transfer[]>([]);

  const look = useCallback(async () => {
    if (!session.token || document.visibilityState === 'hidden') return;
    const r = await listTransfers();
    const incoming = r.transfers.filter((t) => t.direction === 'in' && t.status === 'accepted');
    const seen = readSeen(who);
    if (seen === null) {
      writeSeen(who, incoming.map((t) => t.id));
      return;
    }
    const news = incoming.filter((t) => !seen.includes(t.id));
    if (news.length > 0) {
      void refreshLoyalty();
      setFresh((now) => (news.length === now.length && news.every((n) => now.some((o) => o.id === n.id)) ? now : news));
    }
  }, [session.token, who]);

  useEffect(() => {
    if (!session.token) { setFresh([]); return; }
    void look();
    const timer = window.setInterval(() => void look(), POLL_MS);
    const wake = () => void look();
    document.addEventListener('visibilitychange', wake);
    window.addEventListener(PUSH_RECEIVED_EVENT, wake);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener(PUSH_RECEIVED_EVENT, wake);
    };
  }, [look, session.token]);

  const show = fresh.length > 0 && !playing;
  usePopupHash('transfer-received-popup', show);
  if (!show) return null;

  const close = (go: boolean) => {
    writeSeen(who, [...(readSeen(who) ?? []), ...fresh.map((t) => t.id)]);
    setFresh([]);
    if (go) navigate('/account/share');
  };

  const net = (t: Transfer) => t.net ?? t.amount;
  const points = fresh.filter((t) => t.kind === 'points').reduce((n, t) => n + net(t), 0);
  const wallet = fresh.filter((t) => t.kind === 'wallet').reduce((n, t) => n + net(t), 0);
  const fmt = (n: number) => n.toLocaleString(isAr ? 'ar-EG' : 'en-GB', { maximumFractionDigits: 2 });
  const parts = [
    points > 0 ? (isAr ? `${fmt(points)} نقطة` : `${fmt(points)} points`) : null,
    wallet > 0 ? (isAr ? `${fmt(wallet)} جنيه في محفظتك` : `${fmt(wallet)} EGP in your wallet`) : null,
  ].filter(Boolean).join(isAr ? ' و' : ' and ');
  const from = [...new Set(fresh.map((t) => t.other).filter(Boolean))].join(isAr ? '، ' : ', ');

  return createPortal(
    <div role="dialog" aria-modal="true" data-testid="transfer-received" className="fixed inset-0 z-[999] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150" dir={isAr ? 'rtl' : 'ltr'}>
      <div className="w-full max-w-[20.625rem] rounded-3xl border border-amber-400/50 bg-slate-950 p-5 text-center text-white shadow-2xl animate-in zoom-in-95 duration-150">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-amber-400/50 bg-amber-400/15">
          <Gift className="h-8 w-8 text-amber-400" />
        </div>
        <p className="mt-3 text-lg font-black">{isAr ? '🎁 وصلتك هدية!' : '🎁 You received a gift!'}</p>
        <p className="mt-1 text-2xl font-black text-amber-300">{parts}</p>
        {from && <p className="mt-1 text-sm font-bold text-slate-300">{isAr ? `من ${from}` : `from ${from}`}</p>}
        <button type="button" onClick={() => close(true)} className="mt-4 w-full cursor-pointer rounded-xl bg-amber-400 py-3.5 text-base font-black text-slate-950">{isAr ? 'روح شوف' : 'Go and see'}</button>
        <button type="button" onClick={() => close(false)} className="mt-1 w-full cursor-pointer py-2 text-sm font-bold text-slate-400 underline underline-offset-4">{isAr ? 'تمام' : 'OK'}</button>
      </div>
    </div>,
    document.body,
  );
};

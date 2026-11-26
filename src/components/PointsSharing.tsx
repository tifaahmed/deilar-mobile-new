import React from 'react';
import { useIsAr } from '../context/LanguageContext';
import { navigate, routeHref } from '../router';
import { TransfersPanel } from './TransfersPanel';

/** /account/share — «مشاركة نقاط الولاء»: send points to another player or a family member, answer requests, and read the log. */
export const PointsSharing: React.FC = () => {
  const isAr = useIsAr();
  return (
    <div data-testid="points-sharing" className="space-y-3">
      <h1 className="text-xl font-black text-slate-900">{isAr ? '🤝 مشاركة نقاط الولاء' : '🤝 Share loyalty points'}</h1>
      <p className="text-xs font-semibold leading-relaxed text-slate-600">
        {isAr
          ? 'ابعت نقاطك للاعبين التانيين أو لأفراد أسرتك برقم التليفون أو رقم الكارت. التحويل بيوصل على طول من غير ما اللي بتبعتله يوافق.'
          : 'Send your points to other players or your family by phone or card number. It arrives right away; the other person does not need to accept.'}
      </p>
      <button type="button" data-testid="points-history-link" onClick={() => navigate(routeHref({ quiz: true, quizPath: 'history' }))} className="w-full cursor-pointer rounded-2xl border-2 border-slate-200 bg-white py-3 text-sm font-black text-slate-800">
        {isAr ? '📜 سجل النقاط واللعب' : '📜 Points and play history'}
      </button>
      <TransfersPanel kindOnly="points" withLog noteWhenOff />
    </div>
  );
};

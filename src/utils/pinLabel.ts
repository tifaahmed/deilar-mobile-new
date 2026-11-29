/**
 * The marker of one provider / store on a map: its WHOLE name (long ones wrap onto more lines, never cut) in a bubble that sits on the
 * point and grows upwards. Used with a zero-size icon anchored at the point, so the pointer stays on the spot whatever the name's length.
 */
export function pinLabelHtml(safeName: string, selected: boolean): string {
  return `<div class="absolute bottom-0 left-0 w-max -translate-x-1/2 origin-bottom flex flex-col items-center cursor-pointer transition-transform duration-200 ${selected ? 'scale-125' : 'hover:scale-110'}">
    <div data-pin-bubble class="w-max max-w-[10rem] px-2.5 py-1 rounded-xl bg-white border-2 ${selected ? 'border-amber-400 ring-2 ring-amber-400' : 'border-[#941946]'} shadow-lg text-center">
      <span dir="auto" class="block text-[10px] font-black text-slate-900 leading-tight break-words">${safeName}</span>
    </div>
    <div class="w-2 h-2 bg-[#941946] rotate-45 -mt-1 shadow-xs"></div>
    <div data-pin-stem class="w-0.5 -mt-1 bg-[#941946]" style="height:0"></div>
  </div>`;
}

# Dragging the right-side floating button down must not trigger pull-to-refresh (maps)
المطلوب: "/store/map في كل الخرايط عايز الزرار اللي على اليمين ده اللي بسحبه لتحت لما اسحبه ميعملش ريفرش للصفحة"
## PROGRESS
- [ ] find pull-to-refresh + draggable fab
- [x] PullToRefresh IGNORED += touch-action:none elements (draggable fabs); test added

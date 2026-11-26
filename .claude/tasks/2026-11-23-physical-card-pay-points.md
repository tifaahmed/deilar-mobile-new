# كارت الفيزيكال: الدفع بنقاط الولاء مش معروض
## المطلوب (حرفياً)
"http://localhost:3000/card/physical فى شراء كارت الفيزيكال الدفع بنقاط الولاء مش معروضه"
## PROGRESS
- [~] PhysicalCardOrder.tsx + backend PhysicalCardController use_points
- [x] السبب: PhysicalCardOrder ما كانش بينده refreshLoyalty فلو فتحت /card/physical مباشرة rate=0 فخيار النقاط بيختفي، وكمان بيختفي من غير تفسير لو الرصيد قليل. الحل: refreshLoyalty عند الفتح + سطر توضيحي (points-hint) لما النقاط مش متاحة. 372 test نجحوا.

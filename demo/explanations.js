// Plain-language explanations of model output and the overlay palette.
const reportWords={
  en:{lead:'The model favored {name} with a score of {score}.',study:'This model compares the listed categories for the selected study.',scores:'The bars show the relative scores the model assigned to each category. A higher score means the model favored that category more. These scores are not a person’s chance of having a disease.',map:'The heatmap highlights regions that contributed to the model’s selected class. It can highlight normal anatomy or image markings too. It does not outline a confirmed abnormality.',review:'A qualified clinician needs to review the original scan and clinical information before drawing medical conclusions.',colors:'Red or orange shows stronger model attribution. Pale yellow or faint shading shows weaker attribution. Areas without an overlay have little or no visible attribution at the display threshold. The colors do not show disease severity, location or certainty.',heat:'The heatmap is a visual guide to which image regions influenced the model’s chosen category. It is not a diagnosis or a map of a lesion. '+ 'Red or orange indicates stronger attribution, while faint yellow indicates weaker attribution.'},
  hi:{lead:'मॉडल ने {name} को सबसे अधिक स्कोर {score} दिया।',study:'यह मॉडल चुनी गई जाँच की श्रेणियों की तुलना करता है।',scores:'पट्टियाँ हर श्रेणी का स्कोर दिखाती हैं। अधिक स्कोर का मतलब है कि मॉडल ने उस श्रेणी को अधिक पसंद किया। यह किसी व्यक्ति में बीमारी होने की संभावना नहीं बताता।',map:'रंगीन नक्शा तस्वीर के उन हिस्सों को दिखाता है जिनका मॉडल के परिणाम पर असर पड़ा। सामान्य अंग या तस्वीर के निशान भी रंगीन हो सकते हैं। इससे बीमारी की सीमा तय नहीं होती।',review:'चिकित्सा संबंधी निष्कर्ष के लिए योग्य डॉक्टर को मूल तस्वीर और अन्य जानकारी देखनी चाहिए।',colors:'लाल या नारंगी रंग मॉडल पर अधिक असर दिखाता है। हल्का पीला रंग कम असर दिखाता है। बिना रंग के हिस्से में स्क्रीन पर दिखने लायक असर कम या नहीं है। रंग बीमारी की गंभीरता या पुष्टि नहीं बताते।',heat:'हीटमैप दिखाता है कि तस्वीर के किन हिस्सों ने मॉडल के चुने परिणाम को प्रभावित किया। यह बीमारी की पुष्टि नहीं करता। लाल या नारंगी का असर अधिक और हल्के पीले का असर कम है।'},
  es:{lead:'El modelo favoreció {name} con una puntuación de {score}.',study:'El modelo compara las categorías del estudio seleccionado.',scores:'Las barras muestran las puntuaciones relativas. Una puntuación mayor indica una categoría más favorecida. No representa la probabilidad de enfermedad de una persona.',map:'El mapa resalta regiones que influyeron en la categoría elegida. También puede resaltar anatomía normal o marcas. No delimita una lesión confirmada.',review:'Un profesional cualificado debe revisar la imagen original y la información clínica.',colors:'El rojo o naranja indica mayor influencia del modelo. El amarillo tenue indica menor influencia. Sin color hay poca influencia visible. Los colores no indican gravedad ni confirman enfermedad.',heat:'El mapa muestra qué regiones influyeron en la categoría elegida. El rojo o naranja indica mayor influencia y el amarillo tenue menor. No es un diagnóstico.'},
  fr:{lead:'Le modèle a privilégié {name} avec un score de {score}.',study:'Le modèle compare les catégories de l’examen choisi.',scores:'Les barres montrent les scores relatifs. Un score élevé indique une catégorie davantage privilégiée. Il ne représente pas le risque individuel de maladie.',map:'La carte montre les zones ayant influencé la catégorie choisie. Elle peut aussi souligner des éléments normaux ou des marques. Elle ne délimite aucune lésion confirmée.',review:'Un professionnel qualifié doit examiner l’image originale et les informations cliniques.',colors:'Le rouge ou orange indique une influence plus forte. Le jaune pâle indique une influence plus faible. Sans couleur, l’influence visible est faible. Les couleurs ne montrent pas la gravité ou une maladie confirmée.',heat:'La carte montre les régions qui ont influencé la catégorie choisie. Le rouge ou orange indique une influence plus forte et le jaune pâle une influence plus faible. Ce n’est pas un diagnostic.'},
  bn:{lead:'মডেল {name} বিভাগকে সর্বোচ্চ {score} স্কোর দিয়েছে।',study:'মডেল নির্বাচিত পরীক্ষার বিভাগগুলো তুলনা করে।',scores:'বারগুলো প্রতিটি বিভাগের আপেক্ষিক স্কোর দেখায়। বেশি স্কোর মানে মডেল সেই বিভাগকে বেশি পছন্দ করেছে। এটি ব্যক্তির রোগের সম্ভাবনা নয়।',map:'রঙিন মানচিত্র মডেলের নির্বাচিত ফলে প্রভাব ফেলা অংশ দেখায়। স্বাভাবিক অংশ বা ছবির চিহ্নও রঙিন হতে পারে। এটি রোগের সীমানা নিশ্চিত করে না।',review:'যোগ্য চিকিৎসকের মূল ছবি ও চিকিৎসার তথ্য পর্যালোচনা করা উচিত।',colors:'লাল বা কমলা বেশি প্রভাব এবং হালকা হলুদ কম প্রভাব দেখায়। রং না থাকলে দৃশ্যমান প্রভাব কম। রং রোগের তীব্রতা বা নিশ্চিত রোগ দেখায় না।',heat:'মানচিত্র মডেলের নির্বাচিত ফলে প্রভাব ফেলা অংশ দেখায়। লাল বা কমলা বেশি এবং হালকা হলুদ কম প্রভাব বোঝায়। এটি রোগ নির্ণয় নয়।'}
};
function reportExplanation(record,lang){
  const w=reportWords[lang]||reportWords.en, r=record.result;
  const lead=w.lead.replace('{name}',r.prediction).replace('{score}',(r.confidence*100).toFixed(1)+'%');
  return [lead+' '+w.study,w.scores,w.map,w.review];
}
function explanationIntent(question){
  if(/doctor|clinician|hospital|visit|symptom|डॉक्टर|चिकित्सक|अस्पताल|लक्षण|dakt[eoa]r/i.test(question))return 'doctor';
  const color=/color|colour|colou?r|heat|map|grad.?cam|रंग|colores|couleur|রং/i.test(question);
  if(color&&/how.*(generat|work|made|calculat)|why.*(highlight|color|colour)|कैसे/i.test(question))return 'mapMethod';
  if(color&&/red|orange|yellow|blue|green|specific|different|each|meaning|mean|लाल|पीला|लाल रंग/i.test(question))return 'colors';
  if(color)return 'heat';
  if(/score|probabilit|percent|confidence|स्कोर|प्रतिशत|puntuaci|score|স্কোর/i.test(question))return 'score';
  if(/report|result|explain|meaning|mean|रिपोर्ट|परिणाम|résultat|রিপোর্ট/i.test(question))return 'report';
  return 'other';
}
function mapMethod(lang){
  const descriptions={
    en:'The model combines its final image features with the weights for the selected category. The display scales that map from low to high and overlays warm colors. A bright area influenced the category score, even if it contains normal anatomy or text.',
    hi:'मॉडल तस्वीर की अंतिम विशेषताओं को चुनी गई श्रेणी के वज़न के साथ जोड़कर नक्शा बनाता है। रंग उसी नक्शे के कम और अधिक असर को दिखाते हैं। सामान्य अंग या लिखावट भी रंगीन दिख सकते हैं।',
    es:'El modelo combina las características finales de la imagen con los pesos de la categoría elegida. El mapa se escala y se muestra con colores cálidos. También pueden resaltarse zonas normales.',
    fr:'Le modèle combine les caractéristiques finales de l’image avec les poids de la catégorie choisie. La carte est mise à l’échelle et affichée en couleurs chaudes. Des zones normales peuvent aussi ressortir.',
    bn:'মডেল ছবির শেষ বৈশিষ্ট্য ও নির্বাচিত বিভাগের ওজন মিলিয়ে মানচিত্র তৈরি করে। রং কম ও বেশি প্রভাব দেখায়। স্বাভাবিক অংশও রঙিন হতে পারে।'
  };
  return descriptions[lang]||descriptions.en;
}
function scoreExplanation(record,lang){
  const w=reportWords[lang]||reportWords.en;
  return w.lead.replace('{name}',record.result.prediction).replace('{score}',(record.result.confidence*100).toFixed(1)+'%')+' '+w.scores+' '+w.review;
}
// Answers grounded in the current model output for common follow-up questions.
function contextualAnswer(question,record,lang,previousIntent){
  const q=question.toLowerCase(), w=reportWords[lang]||reportWords.en;
  const scores=Object.entries(record.result.probabilities).sort((a,b)=>b[1]-a[1]);
  const format=([name,value])=>name+' '+(value*100).toFixed(1)+'%';
  if(/other (class|score|category)|all (the )?(score|class|categor)|breakdown|compare|comparison|second|दूसर|तुलना/.test(q)){
    const intro={en:'The model scores are',hi:'मॉडल के स्कोर हैं',es:'Las puntuaciones son',fr:'Les scores sont',bn:'মডেলের স্কোর হলো'}[lang];
    return intro+' '+scores.map(format).join(', ')+'. '+w.scores;
  }
  if(/normal.*(mean|healthy|sure|safe)|healthy|no (disease|pneumonia|tb)|rule out|100%|certain|sure|confirm|accurate|accuracy|reliable|trust|सही|भरोसा|पक्का/.test(q)){
    const text={en:'Even a high score cannot confirm or rule out disease. The model only compares its trained categories. Its score has not been validated as an individual risk estimate. A clinician must review the scan.',hi:'बहुत अधिक स्कोर भी बीमारी की पुष्टि या उसे खारिज नहीं करता। मॉडल केवल अपनी श्रेणियों की तुलना करता है। डॉक्टर को मूल तस्वीर देखनी चाहिए।',es:'Una puntuación alta no confirma ni descarta enfermedad. Un profesional debe revisar la imagen.',fr:'Un score élevé ne confirme ni n’exclut une maladie. Un professionnel doit examiner l’image.',bn:'বেশি স্কোর রোগ নিশ্চিত বা বাতিল করে না। চিকিৎসকের মূল ছবি দেখা উচিত।'}[lang];
    return text;
  }
  if(/where|which part|location|spot|lesion|कहाँ|कौन सा/.test(q))return w.map+' '+w.colors;
  if(/why.*(normal|pneumonia|tuberculosis|tumor|meningioma|glioma)|why.*(predict|choose|chosen|class)|क्यों/.test(q))return scoreExplanation(record,lang)+' '+w.map;
  if(/what is (a |an )?(pneumonia|tuberculosis|tb|meningioma|glioma|tumor)|meaning of (pneumonia|tuberculosis|tb|meningioma|glioma|tumor)/.test(q)&&lang==='en'){
    const definitions={pneumonia:'Pneumonia is an infection that causes inflammation in the lungs.',tuberculosis:'Tuberculosis is an infection caused by bacteria, often affecting the lungs.',tb:'Tuberculosis is an infection caused by bacteria, often affecting the lungs.',meningioma:'A meningioma is a tumor that grows from the membranes surrounding the brain or spinal cord.',glioma:'A glioma is a tumor arising from cells that support the nervous system.',tumor:'A tumor is an abnormal growth of tissue. Its type and significance require medical assessment.'};
    const key=q.match(/pneumonia|tuberculosis|\btb\b|meningioma|glioma|tumor/)[0];
    return definitions[key]+' This general definition does not establish that the scan shows it. '+w.review;
  }
  if(/more detail|elaborat|go on|tell me more|simpler|simple words|और बत|आसान/.test(q)){
    if(['heat','colors','mapMethod'].includes(previousIntent))return w.heat+' '+w.colors+' '+w.map;
    return reportExplanation(record,lang).join('\n\n');
  }
  if(/^(why\??|how so\??|why is that\??|what about it\??)$/.test(q)){
    if(['heat','colors','mapMethod'].includes(previousIntent))return w.map+' '+w.colors;
    return scoreExplanation(record,lang)+' '+w.review;
  }
  return null;
}

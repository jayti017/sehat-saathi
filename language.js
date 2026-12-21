// Reviewed, fixed wording for the research explanation interface.
const SehatSaathiLanguage = {
  en: {
    title: 'Simple explanation', chat: 'Ask about this image', subtitle: 'Questions about this research output', score: 'Explain score', heat: 'Explain colors',
    summary: (name, score) => `The model gave ${name} the highest score (${score}). This score shows which category the model favored. It cannot tell whether a person has a disease. A qualified clinician must interpret the image.`,
    colors: 'The colored areas show which parts of the image influenced the model output. They do not show a confirmed disease or its boundaries.',
    fallback: 'I can explain the model score and colored map. Please ask about either one. A clinician can interpret the scan and answer questions about a diagnosis.'
  },
  hi: {
    title: 'आसान भाषा में जानकारी', chat: 'इस तस्वीर के बारे में पूछें', subtitle: 'इस शोध परिणाम के बारे में सवाल', score: 'स्कोर समझाएँ', heat: 'रंग समझाएँ',
    summary: (name, score) => `मॉडल ने ${name} को सबसे अधिक स्कोर (${score}) दिया। इससे पता चलता है कि मॉडल ने किस श्रेणी को चुना। इससे किसी व्यक्ति में बीमारी की पुष्टि नहीं होती। तस्वीर की व्याख्या योग्य डॉक्टर को करनी चाहिए।`,
    colors: 'रंग दिखाते हैं कि तस्वीर के किन हिस्सों ने मॉडल के परिणाम को प्रभावित किया। इनसे बीमारी या उसकी सीमा की पुष्टि नहीं होती।',
    fallback: 'मैं मॉडल का स्कोर और रंगीन नक्शा समझा सकता हूँ। इनमें से किसी के बारे में पूछें। बीमारी की व्याख्या डॉक्टर कर सकते हैं।'
  },
  es: {
    title: 'Explicación sencilla', chat: 'Pregunta sobre esta imagen', subtitle: 'Preguntas sobre el resultado de investigación', score: 'Explicar puntuación', heat: 'Explicar colores',
    summary: (name, score) => `El modelo dio a ${name} la puntuación más alta (${score}). Esto indica qué categoría prefirió el modelo. La puntuación no confirma una enfermedad. Un profesional cualificado debe interpretar la imagen.`,
    colors: 'Los colores muestran qué partes de la imagen influyeron en el resultado del modelo. No confirman una enfermedad ni sus límites.',
    fallback: 'Puedo explicar la puntuación y el mapa de colores. Pregunta por uno de ellos. Un profesional puede interpretar la imagen.'
  },
  fr: {
    title: 'Explication simple', chat: 'Questions sur cette image', subtitle: 'Questions sur ce résultat de recherche', score: 'Expliquer le score', heat: 'Expliquer les couleurs',
    summary: (name, score) => `Le modèle a donné à ${name} le score le plus élevé (${score}). Cela indique la catégorie privilégiée par le modèle. Ce score ne confirme aucune maladie. Un professionnel qualifié doit interpréter l’image.`,
    colors: 'Les couleurs montrent les zones de l’image qui ont influencé le résultat du modèle. Elles ne confirment aucune maladie ni ses limites.',
    fallback: 'Je peux expliquer le score et la carte colorée. Posez une question sur ces éléments. Un professionnel peut interpréter l’image.'
  },
  bn: {
    title: 'সহজ ভাষায় ব্যাখ্যা', chat: 'এই ছবি সম্পর্কে প্রশ্ন করুন', subtitle: 'গবেষণার ফলাফল সম্পর্কে প্রশ্ন', score: 'স্কোর ব্যাখ্যা করুন', heat: 'রং ব্যাখ্যা করুন',
    summary: (name, score) => `মডেল ${name} বিভাগকে সর্বোচ্চ স্কোর (${score}) দিয়েছে। এটি মডেলের পছন্দের বিভাগ বোঝায়। এই স্কোর দিয়ে কারও রোগ নিশ্চিত করা যায় না। ছবিটি একজন যোগ্য চিকিৎসকের দেখা উচিত।`,
    colors: 'রং দেখায় ছবির কোন অংশ মডেলের ফলাফলে প্রভাব ফেলেছে। এগুলো রোগ বা তার সীমানা নিশ্চিত করে না।',
    fallback: 'আমি মডেলের স্কোর ও রঙিন মানচিত্র ব্যাখ্যা করতে পারি। এগুলোর বিষয়ে প্রশ্ন করুন। চিকিৎসক ছবিটি ব্যাখ্যা করতে পারেন।'
  }
};

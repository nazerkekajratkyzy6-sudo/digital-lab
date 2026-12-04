// Общие константы: этапы, технологии, настройки по умолчанию.
const STAGES = ['register','discovery','choose','prompt','refine','build','submit','showcase','present','vote','result','resources','reflection','feedback','end'];

// 12 форматов = реальные идентификаторы профилей конструктора (PROFILES[].id в ustaz/index.html)
const TECHS = [{id: 'daily', name: 'Күнделікті сабақ'}, {id: 'open', name: 'Ашық сабақ'}, {id: 'classhour', name: 'Сынып сағаты'}, {id: 'tarbie', name: 'Тәрбиелік іс-шара'}, {id: 'extra', name: 'Сыныптан тыс іс-шара'}, {id: 'contest', name: 'Зияткерлік сайыс'}, {id: 'master', name: 'Шеберлік сабағы'}, {id: 'seminar', name: 'Семинар немесе тренинг'}, {id: 'week', name: 'Пән апталығы'}, {id: 'parents', name: 'Ата-аналар жиналысы'}, {id: 'project', name: 'Білім беру жобасы'}, {id: 'other', name: 'Өзге іс-шара'}];

const AI_IDS = ['gemini_canvas','ai_studio','claude','chatgpt','bolt','lovable','other'];

const DEFAULTS = {
  title: 'Vibe Coding',
  org: '«Ш. Уәлиханов атындағы орта мектебі» КММ',
  school: 'Ш. Уәлиханов атындағы орта мектебі',
  date: '04.12.2026',
  time: '17:30',
  seminar: 'Математика және информатика пәндері апталығы',
  topic: 'Vibe Coding: презентациядан интерактивті білім беру ортасына',
  goal: 'Жасанды интеллект пен Vibe Coding технологияларын пайдалана отырып, педагогтердің интерактивті сабақтар мен тәрбиелік іс-шараларға арналған цифрлық білім беру ресурстарын өз бетінше әзірлеу дағдыларын қалыптастыру.',
  lessons: [{ title: 'Умножение смешанных чисел — открытый урок', subject: 'Математика', grade: '5 Б', topic: 'Умножение смешанных чисел', desc: 'Интерактивті ашық сабақ: смешанды сандарды көбейту.', url: '/lessons/umnozhenie-smeshannyh-5b.html' }, { title: 'PROGRESS AI — математикалық турнир', subject: 'Математика', grade: '9', topic: 'Арифметикалық және геометриялық прогрессиялар', desc: 'Интерактивті сабақ: оқушылар сабаққа кіріп, турнир форматында есептер шешеді.', url: 'https://progressia.vercel.app/' }],          // готовые уроки для демонстрации: [{title, subject, grade, topic, desc, url}]; первый — основной
  author: 'Қайратқызы Назерке',
  weekFeedback: 'https://bilim-galaktikasy1.vercel.app/feedback',
  ustazSite: 'https://ustaz-prompt.vercel.app/',        // публичный адрес «Ұстаз Промпт» для участников (пусто = встроенная копия /ustaz/index.html)
  ustazBase: '/ustaz/',
  noms: [ { id:'n1', name:'Көрермендер таңдауы' } ],
  timings: { register:120, discovery:300, choose:120, prompt:240, refine:120, build:900, submit:150, showcase:150, present:150, vote:120, result:60, resources:60, reflection:120, feedback:60 }
};

module.exports = { STAGES, TECHS, AI_IDS, DEFAULTS };

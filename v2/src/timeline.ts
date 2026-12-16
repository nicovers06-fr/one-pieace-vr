export type Vec = [number,number,number]
export type View = [eye:Vec, target:Vec, verticalFov:number]
type Shot = {id:string, title:string, duration:number, view:View, near:View, lines:string[]}
const sequence:Shot[]=[
  {id:'port',title:'La promesse du large',duration:12,
    view:[[0,1.66,6],[0,4,-5],56],near:[[1.25,2.4,1.5],[0,4,-5],49],
    lines:['Sur les quais, on parle encore du dernier voyage du roi des pirates.',
      'Un trésor attendrait quelque part, au bout des mers.',
      'Dans la foule, chacun s’imagine déjà capitaine.']},
  {id:'vortex',title:'Le tourbillon',duration:10,
    view:[[1.5,6,12],[0,-3.6,0],62],near:[[-10,1,6],[0,-3.6,0],71],
    lines:['Au large d’East Blue, la mer se creuse sous une barque.',
      'Pour rester à flot, son passager a trouvé une drôle de cachette.']},
  {id:'drift',title:'Un tonneau à la dérive',duration:10,
    view:[[3.1,-1.47,5.25],[0,-2.36,0],48],near:[[-2.15,-2.17,2.4],[0,-2.72,0],63],
    lines:['Au matin, un tonneau dérive sous les hublots du Lady Mary.',
      'On le hisse à bord. Quelqu’un a déjà soif.']},
  {id:'watch',title:'La corvée de Koby',duration:10,
    view:[[.83,1.37,2.75],[0,.83,0],48],near:[[-1.42,1.13,1.51],[0,1.08,0],56],
    lines:['Sur le navire d’Alvida, Koby frotte le pont depuis l’aube.',
      'La vigie a repéré le paquebot. Koby lâche son balai.']},
  {id:'salon',title:'La valse interrompue',duration:12,
    view:[[0,1.58,5.9],[0,1.7,-1.5],54],near:[[.27,1.41,2.5],[0,1.29,.68],54],
    lines:['À bord du Lady Mary, le bal bat son plein.',
      'Les couples tournent. Le parquet vibre sous leurs pieds.',
      'Une secousse. Les danseurs retiennent leur souffle.']},
  {id:'approach',title:'Miss Love Duck',duration:9,
    view:[[-41,24,-58],[0,6,-10],47],near:[[-5.4,6.42,-4.55],[10,6.31,-25],65],
    lines:['Le navire rose fend le sillage du paquebot.',
      'Les deux coques se rapprochent. Les pirates passent à bord.']},
  {id:'raid',title:'Les ordres d’Alvida',duration:12,
    view:[[-.58,1.45,4.84],[-.36,1.29,0],47],near:[[-2.85,1.42,2.2],[-.74,1.41,0],64],
    lines:['Alvida veut les bijoux du salon et les coffres des cabines.',
      'Koby, lui, reçoit l’ordre de fouiller les réserves.',
      'Il se glisse sous le pont, loin des éclats de voix.']},
  {id:'barrel',title:'Le passager clandestin',duration:14,
    view:[[-.67,1.44,3.98],[-.67,1.12,0],48],near:[[1.47,1.35,2.38],[-.51,1.1,0],60],
    lines:['Dans la cambuse, Koby entend cogner…',
      '… de l’intérieur du tonneau.',
      'Un garçon en jaillit et s’étire comme après une bonne sieste.',
      '« Moi, c’est Luffy ! Tu sais où ils rangent le pain ? »']},
  {id:'meal',title:'Le ventre vide',duration:16,
    view:[[.21,1.47,3.82],[.12,1.04,0],45],near:[[-1.94,1.56,2.14],[-.18,1.21,.2],62],
    lines:['Koby déniche de quoi manger. Luffy attaque les provisions.',
      '« Tu n’as pas vu le pavillon ? Alvida a pris le bateau ! »',
      'Luffy lui tend le reste de son repas. « Et toi, tu l’as choisie, ta capitaine ? »']},
  {id:'dream',title:'Deux rêves',duration:18,
    view:[[-.68,1.36,2.86],[.09,1.28,0],49],near:[[1.78,1.31,1.68],[.2,1.33,0],61],
    lines:['« J’ai pris la mauvaise barque il y a deux ans. Depuis, j’obéis. »',
      'Luffy, lui, a décidé de trouver le One Piece et de devenir roi des pirates.',
      'Koby ose enfin le dire. « Ce que je veux, c’est entrer dans la Marine. »']},
  {id:'challenge',title:'Le premier refus',duration:14,
    view:[[0,1.49,4.84],[0,1.23,0],45],near:[[-1.82,1.23,2.6],[.51,1.36,0],65],
    lines:['Sur le pont, Alvida attend Koby. Elle exige qu’il revienne.',
      'Un pas. Puis un autre. Cette fois, il la regarde dans les yeux.',
      '« Plus jamais. Je choisirai moi-même où je vais. »']},
  {id:'rebound',title:'Un drôle de rebond',duration:12,
    view:[[-.29,1.23,4.1],[-.24,1.21,0],46],near:[[1.53,1.16,2.26],[-.24,1.24,0],62],
    lines:['Luffy s’interpose. Koby recule.',
      'Sous le choc, le corps de Luffy se déforme et reprend sa place.',
      'Le fruit qu’il a mangé l’a rendu élastique.']},
  {id:'launch',title:'Le bras élastique',duration:11,
    view:[[-.56,1.33,5.04],[.06,1.55,0],52],near:[[-3.73,1.35,2.82],[.21,1.45,0],59],
    lines:['Luffy arme son geste. Les marins se figent.',
      'Son bras file à travers le pont. Alvida s’envole !']},
  {id:'boat',title:'À bord, tous les deux',duration:14,
    view:[[1.28,-1.23,4.51],[0,-2.43,0],47],near:[[.08,-1.81,1.64],[0,-2.03,0],65],
    lines:['Une petite barque suffit pour repartir. Koby regarde le pont s’éloigner.',
      '« Et maintenant, capitaine ? On met le cap sur quoi ? »',
      '« Il me faut un équipage. Tu connais un bon sabreur ? »']},
  {id:'horizon',title:'Cap sur le prochain port',duration:8,
    view:[[4.31,-.27,-7.2],[0,-1.45,1.45],43],near:[[-1.18,-1.43,-2.68],[0,-1.82,.31],65],
    lines:['Une base de la Marine, un prisonnier dont tout le monde parle…',
      'La barque file vers le prochain port.']},
]
let elapsed=0
export const shots=sequence.map((s,index)=>{
  const start=elapsed
  elapsed+=s.duration
  return {...s,index,start,end:elapsed}
})
export const duration=elapsed
export function at(seconds:number){
  const time=Number.isFinite(seconds)?Math.min(duration,Math.max(0,seconds)):0
  const shot=shots.find(s=>time<s.end)??shots[shots.length-1]
  const local=time-shot.start
  const progress=local/shot.duration
  const line=shot.lines[Math.min(shot.lines.length-1,Math.floor(progress*shot.lines.length))]
  return {time,shot,local,progress,line}
}
export function clock(t:number){
  const s=Math.floor(Math.max(0,t)||0)
  return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
}

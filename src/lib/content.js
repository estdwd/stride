/* Stride auto-content: 1000 daily plans, 500 weekly challenges, 6000 dumb notes.
   Generated deterministically from topic banks below — same for everyone, rotates
   by date, no admin action needed. Admin-set plans/challenges/notes still merge in. */

// [topic, very simple explanation, question, answer]
const BANK = {
English: [
['Subject-verb agreement','The verb must match the subject. One person = "goes". Many people = "go".','Choose: "The list of items ___ on the table." (is/are)','is — the subject is "list", not "items".'],
['Synonyms','A synonym is a word with almost the same meaning, like big and huge.','Synonym of "candid"?','Frank / honest.'],
['Antonyms','An antonym is the opposite meaning, like hot and cold.','Antonym of "scarce"?','Plentiful / abundant.'],
['Idioms','An idiom means something different from its words. "Break the ice" = start talking freely.','Meaning of "once in a blue moon"?','Very rarely.'],
['Comprehension','Read the passage first, then answer only from what it says, not what you think.','First step in comprehension?','Read the passage carefully before the questions.'],
['Concord with either/or','With either...or, the verb follows the nearer subject.','"Either the teacher or the students ___ coming." (is/are)','are — "students" is nearer.'],
['Prepositions','Small words like in, on, at show position or time. "Good at", "afraid of", "interested in".','"She is good ___ Mathematics."','at'],
['Tenses','Past tense = it already happened. Present perfect = happened, still matters now: "has gone".','Past tense of "lie" (recline)?','Lay.'],
['Lexis: register','Register = special words for a field. Court words: judge, witness, verdict.','Which word belongs to banking? (verdict/ledger/scalpel)','Ledger.'],
['Stress pattern','Stress is the loud part of a word. PHO-to-graph, pho-TO-gra-phy.','Stress in "photography"?','Second syllable: pho-TO-graphy.'],
['Cloze passage','Fill blanks using grammar + meaning of the whole sentence.','In cloze, what decides the answer?','Both grammar and context.'],
['Summary writing','Say the main points in your own short words. No examples, no your opinion.','Summary must not contain?','Examples or personal opinion.'],
['Phrasal verbs','Verb + small word = new meaning. "Put off" = postpone.','"Call off" means?','Cancel.'],
['Articles','Use "a" before consonant sounds, "an" before vowel sounds, "the" for a specific one.','"___ honest man" (a/an)','An — honest starts with a vowel sound.'],
['Reported speech','Reporting pushes tense back: "I am tired" → He said he was tired.','Report: She said, "I will come."','She said she would come.'],
['The Lekki Headmaster','Know the set novel: characters, themes, and who did what. JAMB asks direct facts.','Why read the set novel yourself?','Questions ask direct facts from the book.']],
Mathematics: [
['Indices','Power means multiply by itself. 2³ = 2×2×2 = 8. Add powers when multiplying same base.','Simplify 2³ × 2²','2⁵ = 32.'],
['Logarithms','Log is the opposite of power. log₁₀100 = 2 because 10² = 100.','log₂8 = ?','3, because 2³ = 8.'],
['Quadratic equations','x² stuff. Factorise or use formula x = (-b ± √(b²-4ac)) / 2a.','Solve x² - 5x + 6 = 0','x = 2 or x = 3.'],
['Simultaneous equations','Two equations, two unknowns. Eliminate one letter, solve, substitute back.','x+y=5, x-y=1. x=?','x = 3, y = 2.'],
['Percentage','Percent means out of 100. 25% of 80 = 25/100 × 80 = 20.','15% of 200?','30.'],
['Ratio','Share in parts. Ratio 2:3 of 50 → 5 parts, each 10 → 20 and 30.','Share ₦600 in ratio 1:2','₦200 and ₦400.'],
['Angles in triangle','Angles inside a triangle always add to 180°.','Angles 50° and 60°, third?','70°.'],
['Circle theorems','Angle in a semicircle is 90°. Same segment angles are equal.','Angle in a semicircle?','90 degrees.'],
['Trigonometry','SOH CAH TOA. sin = opposite/hypotenuse.','sin 30° = ?','0.5 (1/2).'],
['Differentiation','Derivative = slope. Bring power down, reduce power by 1: d/dx x³ = 3x².','Differentiate 5x²','10x.'],
['Integration','Opposite of differentiation. Add 1 to power, divide by new power.','∫3x² dx','x³ + c.'],
['Probability','Chance = wanted outcomes ÷ all outcomes.','Chance of head on a coin?','1/2.'],
['Mean median mode','Mean = average. Median = middle. Mode = most common.','Mode of 2,3,3,5?','3.'],
['Sequences','AP adds same number. GP multiplies same number.','Next: 3, 6, 12, 24, ?','48 (GP, ×2).'],
['Sets','Union = everything together. Intersection = only common ones.','n(A∩B) means?','Number in both A and B.'],
['Surds','√2 cannot finish as decimal, leave it as √2. Rationalise by multiplying top and bottom.','Simplify √50','5√2.']],
Physics: [
['Velocity','Velocity = distance ÷ time, with direction. Speed has no direction.','60 km in 2 h, velocity?','30 km/h.'],
['Acceleration','How fast speed changes. a = (v-u)/t.','0 to 20 m/s in 4 s?','5 m/s².'],
['Newton laws','1st: things stay. 2nd: F=ma. 3rd: action = reaction.','Force for 2 kg at 3 m/s²?','6 N.'],
['Work and energy','Work = force × distance. Energy is ability to do work.','10 N over 5 m?','50 J.'],
['Power','Power = work ÷ time. Measured in watts.','100 J in 5 s?','20 W.'],
['Ohm law','V = IR. Voltage = current × resistance.','I=2A, R=5Ω, V=?','10 V.'],
['Series circuits','Series: current same everywhere, resistances add up.','2Ω + 3Ω in series?','5Ω.'],
['Parallel circuits','Parallel: voltage same, total resistance gets smaller.','Two 4Ω in parallel?','2Ω.'],
['Waves','v = fλ. Speed = frequency × wavelength.','f=50Hz, λ=2m, v=?','100 m/s.'],
['Reflection','Angle in = angle out. Mirror images are laterally inverted.','Incident 30°, reflected?','30°.'],
['Refraction','Light bends when speed changes entering another medium.','Why does a straw look bent in water?','Refraction of light.'],
['Heat','Heat moves hot to cold: conduction, convection, radiation.','Heat transfer in vacuum?','Radiation.'],
['Pressure','Pressure = force ÷ area. Small area = big pressure.','100 N on 2 m²?','50 Pa.'],
['Density','Density = mass ÷ volume.','60 kg in 3 m³?','20 kg/m³.'],
['Magnetism','Like poles repel, unlike poles attract.','North + north?','Repel.'],
['Radioactivity','Unstable nucleus throws out alpha, beta or gamma. Half-life = time to halve.','Most penetrating radiation?','Gamma rays.']],
Chemistry: [
['Atomic structure','Protons + neutrons in nucleus, electrons round it. Proton number = identity.','Protons in carbon (Z=6)?','6.'],
['Periodic table','Groups = columns, similar behaviour. Periods = rows.','Group 1 metals called?','Alkali metals.'],
['Ionic bonding','Metal gives electrons to non-metal. Opposite charges attract.','NaCl bond type?','Ionic.'],
['Covalent bonding','Atoms share electrons. Like H₂O, CO₂.','Bond in methane?','Covalent.'],
['Acids and bases','Acid pH below 7, base above 7, neutral = 7.','pH of pure water?','7.'],
['Mole concept','1 mole = 6.02×10²³ particles. Moles = mass ÷ molar mass.','Moles in 18 g water (Mr=18)?','1 mole.'],
['Electrolysis','Electricity splits compounds. Cations go to cathode.','At cathode, ions gain?','Electrons (reduction).'],
['Oxidation','OIL RIG: Oxidation Is Loss, Reduction Is Gain of electrons.','Oxidation means?','Loss of electrons.'],
['Organic: alkanes','Alkanes: single bonds, formula CnH2n+2. Methane CH₄.','Formula of ethane?','C₂H₆.'],
['Alkenes','Double bond, decolourise bromine water. Ethene C₂H₄.','Test for alkene?','Bromine water goes colourless.'],
['Gas laws','Boyle: pressure up, volume down (constant temp).','Boyle law keeps what constant?','Temperature.'],
['Rates of reaction','Faster with heat, concentration, surface area, catalyst.','Catalyst does what?','Speeds reaction, unchanged itself.'],
['Equilibrium','Forward and backward reactions balance. Le Chatelier: system fights change.','Adding reactant shifts equilibrium?','To the right (products).'],
['Separation techniques','Filtration, distillation, chromatography, evaporation.','Separate salt from water?','Evaporation/crystallisation.'],
['Water hardness','Hard water wastes soap. Caused by Ca²⁺ and Mg²⁺.','Temporary hardness removed by?','Boiling.'],
['Metals reactivity','K Na Ca Mg Al Zn Fe Pb H Cu Ag Au — most reactive first.','More reactive: zinc or copper?','Zinc.']],
Biology: [
['Cell structure','Cell = smallest living unit. Mitochondria make energy.','Powerhouse of cell?','Mitochondria.'],
['Photosynthesis','Plants make food: CO₂ + water + sunlight → glucose + oxygen.','Gas released in photosynthesis?','Oxygen.'],
['Respiration','Cells release energy from glucose. Aerobic needs oxygen.','Aerobic respiration product besides CO₂?','Water + energy (ATP).'],
['Digestion','Food broken small. Amylase digests starch in mouth.','Enzyme for starch?','Amylase.'],
['Circulation','Heart pumps blood. Arteries away, veins return.','Largest artery?','Aorta.'],
['Genetics','Genes carry traits. Dominant shows, recessive hides.','Genotype Aa is called?','Heterozygous.'],
['Evolution','Organisms change over time. Natural selection: fittest survive.','Who proposed natural selection?','Charles Darwin.'],
['Ecology','Food chain: producer → herbivore → carnivore.','First in food chain?','Producer (green plant).'],
['Reproduction','Sexual = two parents, variation. Asexual = one parent, identical.','Advantage of sexual reproduction?','Variation.'],
['Excretion','Removing waste. Kidneys filter blood, make urine.','Main excretory organ in man?','Kidney.'],
['Nervous system','Brain + spinal cord + nerves. Reflex is fast, no thinking.','Reflex action example?','Pulling hand from hot object.'],
['Hormones','Chemical messengers in blood. Insulin controls sugar.','Insulin made where?','Pancreas.'],
['Classification','Kingdom to species. Binomial: Genus species.','Human scientific name?','Homo sapiens.'],
['Microorganisms','Bacteria, viruses, fungi. Some cause disease, some help.','Malaria caused by?','Plasmodium (protozoan).'],
['Nutrition','Balanced diet: carbs, protein, fats, vitamins, minerals, water.','Protein needed for?','Growth and repair.'],
['Adaptation','Features helping survival, like camel storing fat in hump.','Fish adaptation for water?','Gills for breathing.']],
Literature: [
['Poetry devices','Metaphor says one thing IS another. Simile uses like/as.','"Her smile is sunshine" device?','Metaphor.'],
['Drama terms','Soliloquy = character alone speaking thoughts. Aside = heard by audience only.','Character alone on stage speaking?','Soliloquy.'],
['Prose: plot','Plot = arranged events: exposition, climax, resolution.','Highest tension point?','Climax.'],
['Characterisation','How writer shows character: speech, action, description.','Round character means?','Complex, develops.'],
['Themes','Main ideas of a work: love, power, betrayal, freedom.','Theme vs topic?','Theme is the message, topic is subject.'],
['African literature','Writers like Achebe show African life and colonial clash.','Author of Things Fall Apart?','Chinua Achebe.'],
['Shakespeare','Plays: tragedy ends in death, comedy ends happily.','Macbeth is a?','Tragedy.'],
['Rhyme scheme','Label line endings ABAB. Same letter = same rhyme sound.','ABAB pattern called?','Alternate rhyme.'],
['Irony','Saying opposite of meaning, or outcome opposite of expected.','Verbal irony example type?','Sarcasm.'],
['Narrative voice','First person "I", third person "he/she". Omniscient knows all.','All-knowing narrator?','Omniscient.'],
['Setting','Where and when story happens. Affects mood and plot.','Setting includes?','Place and time.'],
['Symbolism','Object stands for bigger idea: dove = peace.','Dove symbolises?','Peace.'],
['Tragic flaw','Hero weakness causing downfall, like Macbeth ambition.','Macbeth flaw?','Ambition.'],
['Oral literature','Proverbs, folktales, riddles passed by mouth.','Proverb function?','Teach wisdom briefly.'],
['Stanza forms','Couplet 2 lines, quatrain 4, sonnet 14.','Lines in a sonnet?','14.'],
['Diction','Word choice. Formal diction = serious words.','Diction means?','Choice of words.']],
Government: [
['Democracy','Rule by people through elections. Majority rule, minority rights.','Democracy literally means?','Rule by the people.'],
['Constitution','Supreme law of country. Rigid is hard to amend.','Nigeria constitution type?','Written and rigid.'],
['Separation of powers','Legislature makes law, executive implements, judiciary interprets.','Who interprets laws?','Judiciary.'],
['Federalism','Power shared centre + states. Nigeria, USA.','Nigeria states number?','36 states + FCT.'],
['Political parties','Groups seeking power through elections.','Party manifesto is?','Document of programmes/promises.'],
['Electoral systems','Simple majority: most votes wins. Proportional shares seats by votes.','Nigeria presidential system?','Simple majority with spread requirement.'],
['INEC','Independent National Electoral Commission conducts elections.','INEC full meaning?','Independent National Electoral Commission.'],
['Local government','Closest tier to people. 774 LGAs in Nigeria.','LGAs in Nigeria?','774.'],
['Rule of law','Nobody above law, even leaders. Dicey popularised it.','Rule of law champion?','A.V. Dicey.'],
['Human rights','Basic freedoms: life, speech, movement, fair hearing.','Right to fair hearing chapter?','Chapter IV, 1999 Constitution.'],
['Military rule','Soldiers seize power by coup, rule by decree.','First military coup Nigeria?','15 January 1966.'],
['Colonialism','Foreign control of territory. Indirect rule used chiefs.','Indirect rule introduced by?','Lord Lugard.'],
['Nationalism','Love of country, push for independence.','First Nigerian nationalist party?','NNDP (1923).'],
['Pressure groups','Influence government without seeking power: NLC, ASUU.','ASUU is a?','Pressure group / trade union.'],
['Public opinion','Views of people on issues, via media and polls.','Mass media role?','Inform and shape opinion.'],
['Citizenship','Legal membership of a country: birth, registration, naturalisation.','Citizenship by birth called?','Jus soli / by birth.']],
'CRS/IRS': [
['Creation','God created heaven and earth in six days, rested seventh.','Man created on which day?','Sixth day.'],
['Abraham','Father of faith, called from Ur, promised many descendants.','Abraham original name?','Abram.'],
['Moses','Led Israelites out of Egypt, received Ten Commandments.','Sea crossed in Exodus?','Red Sea.'],
['Jesus parables','Stories with lessons: Good Samaritan = love your neighbour.','Prodigal son teaches?','Forgiveness / God love for sinners.'],
['Sermon on Mount','Beatitudes: blessed are the poor in spirit, meek, merciful.','"Blessed are the meek" promise?','They shall inherit the earth.'],
['Early church','Pentecost: Holy Spirit came, Peter preached, 3000 converted.','Pentecost converts number?','About 3,000.'],
['Paul journeys','Paul spread gospel to Gentiles, wrote many epistles.','Paul former name?','Saul.'],
['Prophets','Spoke God message. Elijah challenged Baal prophets.','Prophet taken in whirlwind?','Elijah.'],
['Kings of Israel','Saul first king, David second, Solomon wise builder of temple.','First king of Israel?','Saul.'],
['Islam: five pillars','Shahada, Salat, Zakat, Sawm, Hajj.','Zakat means?','Almsgiving to the poor.'],
['Quran','Revealed to Prophet Muhammad through Angel Jibril.','First surah revealed?','Al-Alaq (first verses).'],
['Hadith','Sayings and actions of Prophet Muhammad.','Hadith collectors example?','Bukhari and Muslim.'],
['Ramadan','Month of fasting from dawn to sunset.','Fasting pillar called?','Sawm.'],
['Zakat calculation','2.5% of qualifying wealth yearly.','Zakat rate?','2.5%.'],
['Hajj','Pilgrimage to Makkah once in lifetime if able.','Hajj month?','Dhul-Hijjah.'],
['Moral teachings','Honesty, kindness, justice in both faiths.','Golden rule?','Treat others as you want treated.']],
Economics: [
['Demand','Price up, quantity demanded down. Law of demand.','Demand curve slopes?','Downward left to right.'],
['Supply','Price up, quantity supplied up.','Supply curve slopes?','Upward.'],
['Equilibrium price','Where demand meets supply.','Shortage occurs when price is?','Below equilibrium.'],
['Elasticity','How much quantity responds to price change.','Elastic demand value?','Greater than 1.'],
['Market structures','Perfect competition many sellers; monopoly one seller.','Monopoly seller number?','One.'],
['Money functions','Medium of exchange, measure of value, store of value.','Money main function?','Medium of exchange.'],
['Inflation','General price rise, money loses value.','Inflation effect on savings?','Reduces purchasing power.'],
['Unemployment','Willing and able but no job. Types: frictional, structural, cyclical.','Job change unemployment?','Frictional.'],
['GDP','Total value of goods/services produced in country in a year.','GDP full meaning?','Gross Domestic Product.'],
['Fiscal policy','Government tax and spending to control economy.','Fiscal policy tools?','Taxation and government expenditure.'],
['Monetary policy','Central bank controls money supply and interest rate.','Nigeria central bank?','CBN.'],
['International trade','Exports sell out, imports buy in. Balance of trade = exports - imports.','Favourable balance when?','Exports exceed imports.'],
['Population','High growth strains resources; dependency ratio matters.','Dependency ratio measures?','Dependents vs working population.'],
['Production','Land, labour, capital, entrepreneur are factors.','Reward for labour?','Wages/salaries.'],
['Cost concepts','Fixed cost stays, variable changes with output.','Rent is which cost?','Fixed cost.'],
['Utility','Satisfaction from consuming. Diminishing marginal utility each extra.','Total utility max when marginal?','Zero.']],
Accounting: [
['Accounting equation','Assets = Capital + Liabilities. Always balances.','Assets ₦500k, liabilities ₦200k, capital?','₦300,000.'],
['Double entry','Every transaction: debit one account, credit another.','Buy goods cash: debit?','Purchases account.'],
['Trial balance','List of balances to check arithmetic accuracy.','Trial balance proves?','Arithmetical accuracy only.'],
['Depreciation','Asset value falls with use. Straight line = equal yearly.','Cost ₦100k, 10% straight line yearly?','₦10,000.'],
['Cash book','Records cash and bank. Discount allowed/received columns.','Discount received is?','Income/gain.'],
['Bank reconciliation','Explain difference cash book vs bank statement.','Unpresented cheque effect?','Bank balance higher than cash book.'],
['Control accounts','Check ledger accuracy: sales ledger, purchases ledger.','Debtors control checks?','Sales ledger.'],
['Partnership','2-20 owners, profit shared by agreement, appropriation account.','Interest on drawings is?','Charge against partner.'],
['Company accounts','Shares, debentures. Dividend paid to shareholders.','Debenture holders are?','Creditors of company.'],
['Ratio analysis','Current ratio = current assets ÷ current liabilities.','Ideal current ratio?','2:1.'],
['Manufacturing account','Finds cost of production: prime cost + factory overheads.','Prime cost = ?','Direct materials + direct labour + direct expenses.'],
['Incomplete records','Use statement of affairs to find capital/profit.','Opening capital found by?','Statement of affairs.'],
['Suspense account','Temporary home for difference until error found.','Suspense opened when?','Trial balance disagrees.'],
['Accruals','Prepayment is asset, accrual is liability. Matching concept.','Rent prepaid shown as?','Current asset.'],
['Bad debts','Debtors who wont pay: expense. Provision for doubtful debts.','Bad debt written off entry?','Debit P&L, credit debtor.'],
['Final accounts','Trading account gross profit, P&L net profit, balance sheet position.','Gross profit = ?','Sales - cost of goods sold.']],
Commerce: [
['Trade','Buying and selling. Home trade inside country, foreign across borders.','Entrepot trade means?','Import and re-export.'],
['Retail trade','Sells small quantity to final consumer.','Retailer sells to?','Final consumer.'],
['Wholesale','Buys bulk from producer, sells to retailers.','Wholesaler breaks?','Bulk.'],
['Transport','Road flexible, rail bulky, air fastest, water cheapest bulk.','Cheapest for bulky goods?','Water transport.'],
['Insurance','Pool risk. Premium paid, indemnity restores position.','Insurance principle of indemnity?','Restore to former position, no profit.'],
['Banking','Commercial banks take deposits, give loans, cheques.','Central bank main role?','Regulate money and banks.'],
['Advertising','Inform and persuade buyers. Informative vs persuasive.','Advertising aim?','Increase sales / inform.'],
['Warehousing','Store goods safely until needed. Bonded warehouse for customs.','Bonded warehouse stores?','Imported goods before duty paid.'],
['Communication','Post, telephone, internet move information.','Fastest written communication?','Email/internet.'],
['Business organisation','Sole trader one owner; partnership; company limited liability.','Limited liability means?','Loss limited to investment.'],
['Cooperatives','Members own together, share surplus by patronage.','Cooperative principle?','Democratic control, one member one vote.'],
['Marketing','Product, price, place, promotion: 4Ps.','4Ps are?','Product, Price, Place, Promotion.'],
['Consumer protection','SON, NAFDAC protect buyers from fake goods.','NAFDAC regulates?','Food and drugs.'],
['E-commerce','Buying/selling online. Payment by transfer/card.','E-commerce advantage?','Wide market, 24/7.'],
['Documents of trade','Invoice, receipt, credit note, debit note.','Credit note issued when?','Goods returned / overcharged.'],
['Entrepreneurship','Starting business, bearing risk for profit.','Entrepreneur reward?','Profit.']]
};

/* v17.20 extra topic cores */
const BANK2={
English:[['Modal verbs','Can, must, should show ability, duty, advice. "You must rest" = duty.','"You ___ submit today" (must/might) for duty','must'],['Passive voice','Object becomes subject: "The book was read by Ada."','Passive of "Ada wrote it"','It was written by Ada.'],['Relative clauses','Who for people, which for things, that for both.','"The man ___ called" (who/which)','who'],['Vocabulary in context','Guess word meaning from surrounding sentence clues.','Best clue for unknown word?','Context around it.']],
Mathematics:[['Linear equations','Balance both sides: do same thing to left and right.','Solve 2x+4=10','x=3.'],['Bearings','Measured clockwise from North, three figures: 045°.','Bearing of east?','090°.'],['Matrices','Add matching positions. Multiply rows by columns.','Order of 2 rows 3 cols?','2 by 3.'],['Variation','Direct: y=kx. Inverse: y=k/x.','y varies inversely as x means?','y = k/x.']],
Physics:[['Refraction index','n = sin i / sin r = speed in vacuum / speed in medium.','n for glass about?','1.5.'],['Electric field','Region where charge feels force. E=F/q.','Unit of electric field?','N/C or V/m.'],['Simple harmonic','Acceleration proportional to displacement, toward centre.','Pendulum period depends on?','Length and g.'],['Semiconductors','Conductivity between conductor and insulator; doping helps.','Example semiconductor?','Silicon.']],
Chemistry:[['Titration','Known concentration finds unknown using indicator end point.','End point shown by?','Indicator colour change.'],['Electrochemical series','More reactive metal displaces less reactive from salt.','Zinc in copper sulfate?','Zinc displaces copper.'],['Polymers','Long chains of monomers. Polythene from ethene.','Monomer of polythene?','Ethene.'],['Acid rain','SO2 and NOx dissolve in rain forming acids.','Gas causing acid rain?','Sulfur dioxide.']],
Biology:[['DNA','Double helix; A-T, C-G base pairing.','Base pairing with adenine?','Thymine.'],['Immunity','Antibodies fight antigens; memory cells respond faster next time.','Cells making antibodies?','B lymphocytes.'],['Plant hormones','Auxin causes bending toward light.','Phototropism hormone?','Auxin.'],['Blood groups','A, B, AB, O. O is universal donor.','Universal donor?','Group O.']],
Literature:[['Alliteration','Same starting sound repeated: "silent snakes".','Device in "big brown bear"?','Alliteration.'],['Foreshadowing','Hint of what will happen later.','Foreshadowing purpose?','Build expectation.'],['Satire','Mocking society to expose faults.','Satire aims to?','Criticise through humour.'],['Elegy','Poem mourning the dead.','Elegy tone?','Sorrowful.']],
Government:[['Judicial review','Courts can declare government action unconstitutional.','Judicial review protects?','Constitution supremacy.'],['Bicameralism','Two legislative houses: Senate and House of Reps.','Nigeria legislature is?','Bicameral.'],['Decentralisation','Power spread to lower levels.','Devolution means?','Power transferred to regions.'],['Electoral malpractice','Rigging, vote buying, ballot stuffing.','Vote buying is?','Electoral malpractice.']],
'CRS/IRS':[['Beatitudes','Blessings in Sermon on Mount for humble, merciful, pure.','Blessed are the pure in heart promise?','They shall see God.'],['Holy Spirit gifts','Wisdom, knowledge, faith, healing, prophecy.','Gift at Pentecost sign?','Tongues of fire / languages.'],['Sadaqah','Voluntary charity beyond zakat.','Sadaqah differs from zakat how?','Voluntary, any amount.'],['Prophet character','Honesty (Al-Amin), mercy, patience.','Al-Amin means?','The trustworthy.']],
Economics:[['Opportunity cost','Next best alternative forgone.','Choosing school over job cost?','Forgone earnings.'],['Scale economies','Bigger production lowers average cost.','Bulk buying is which economy?','Purchasing economy.'],['Exchange rate','Price of one currency in another.','Naira depreciation effect?','Imports costlier.'],['Tax types','Direct tax on income; indirect on spending (VAT).','VAT is?','Indirect tax.']],
Accounting:[['Depreciation reducing balance','Fixed % of book value each year.','Reducing balance charge over time?','Decreases yearly.'],['Shares issue','Ordinary shares ownership; preference fixed dividend.','Preference dividend?','Fixed rate.'],['Cash flow','Operating, investing, financing activities.','Buying machine is?','Investing outflow.'],['Goodwill','Value of reputation above net assets.','Goodwill arises on?','Purchase of business.']],
Commerce:[['Stock exchange','Market for shares and securities.','Nigeria stock market regulator?','SEC.'],['Trade associations','Protect members interests, e.g. MAN.','Chamber of commerce role?','Promote trade.'],['Price mechanism','Demand and supply set price in free market.','Price rises when demand?','Exceeds supply.'],['Business finance','Shares, loans, retained profit, overdraft.','Short-term finance example?','Bank overdraft.']]};
Object.keys(BANK2).forEach(k=>{BANK[k]=[...BANK[k],...BANK2[k]]});

const ANGLES = [
['in one minute','Say it in one breath, then one example. If you can teach it, you know it.'],
['the exam trap','JAMB loves the small twist. Read every word before you pick.'],
['with a real-life picture','Picture it happening around you. Real pictures stick in memory.'],
['step by step','Do not jump. One small step, check it, next step.'],
['common mistake','Most students miss this exact point. Slow down here and you gain the mark.'],
['memory hook','Make a silly sentence from the key words. Silly is memorable.'],
['quick drill','Answer out loud in 20 seconds. Speed plus accuracy wins CBT.'],
['why it matters','This topic connects to bigger questions. Master the base, the rest gets easy.'],
['formula first','Write the rule or formula before touching numbers or options.'],
['elimination style','Cross out two wrong options first. Now it is 50-50 or better.'],
['teach a friend','Explain like your friend is 10 years old. Simple words only.'],
['past-question style','This is exactly how JAMB phrases it. Spot the keyword.'],
['one example, one try','Study the example, cover it, redo it alone.'],
['night revision','Last thing before sleep: read, close eyes, recall.'],
['morning boost','Fresh brain, hard topic first, easy wins after.'],
['check yourself','After answering, ask: does this make sense? Units, size, meaning.'],
['keyword hunt','Underline the keyword in the question. It tells you the topic.'],
['no-panic version','Breathe. You have seen this before. Start from what you know.'],
['diagram it','Draw it. A rough sketch beats a blank stare.'],['units check','Units must match. Wrong unit, wrong answer.'],['two-option duel','Down to two? Find the one word that separates them.'],['reverse engineer','Work backwards from options to question.'],['story version','Turn it into a tiny story with names and places.'],['colour code','Highlight givens, circle what is asked.'],['formula family','Group formulas that travel together.'],['error diary','Write your mistake once, never pay for it twice.'],['60-second teach','Teach it in 60 seconds or reread.'],['examiner mind','What mark is the examiner hiding here?'],['Nigerian example','Use market, fuel, school examples to anchor it.'],['final-five','Last five minutes: check, do not change without reason.']];

const rng = seed => { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
const hash = str => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
export const daySeed = (d = new Date()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
function shuffled(arr, seed) { const a = [...arr], r = rng(seed); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

export const SUBJECTS11 = Object.keys(BANK);
export const TOPICS = SUBJECTS11.flatMap(sub => BANK[sub].map(([topic, simple, q, a]) => ({ subject: sub, topic, simple, q, a })));

/* ---- 6000 notes (5 shown per day, each one long) ---- */
export const NOTES = Array.from({ length: 6000 }, (_, i) => {
  const t = TOPICS[i % TOPICS.length], [angle, tip] = ANGLES[Math.floor(i / TOPICS.length) % ANGLES.length];
  return { id: 'auto-note-' + i, subject: t.subject, topic: t.topic, title: t.topic + ' — ' + angle, tip, simple: t.simple, question: t.q, answer: t.a };
});
const METHOD = {
  English: ['Read the whole sentence first. Do not answer from one word.', 'Find the keyword: subject, verb, tense, or the word being tested.', 'Say the rule in your head in simple words.', 'Test every option inside the sentence. The wrong ones will sound or mean wrong.', 'Pick the one that fits grammar AND meaning. Both must agree.'],
  Mathematics: ['Write down what is given and what you are looking for.', 'Write the formula or rule first, before any numbers.', 'Put the numbers in slowly, one line at a time. Never do two steps in your head.', 'Work it out step by step. Keep the equals signs lined up.', 'Check: does the answer size make sense? Put it back in and test it.'],
  Physics: ['List the given values with their units.', 'Write the formula that connects them.', 'Change every unit to standard units (m, s, kg) before you start.', 'Substitute, then calculate one step at a time.', 'Write the unit with your answer. No unit, no full mark.'],
  Chemistry: ['Identify the substances and what type of reaction or idea this is.', 'Write the equation or rule. Balance it if it is an equation.', 'Use moles when mass is given: moles = mass ÷ molar mass.', 'Follow the ratio in the equation. Ratio is the whole game.', 'Check charges, states and units before you finish.'],
  Biology: ['Name the structure or process first. Exact names earn marks.', 'Say where it happens in the body or cell.', 'Say what goes in and what comes out.', 'Link structure to function: how does its shape help its job?', 'Use the keywords: enzyme, hormone, membrane, energy. Examiners hunt for them.'],
  Literature: ['Name the device, theme or technique. Use the correct term.', 'Quote or point to the exact line or moment as evidence.', 'Say what it shows about the character or theme.', 'Explain the effect on the reader. Do not just retell the story.', 'Link back to the question in your last sentence.'],
  Government: ['Define the key term first, in one clear sentence.', 'Give the features as a list. One feature per line.', 'Add a Nigerian example. Examples separate A from B.', 'State the importance or problem, whichever the question asks.', 'End with a short conclusion that answers the question directly.'],
  'CRS/IRS': ['Recall the story or teaching: who, where, what happened.', 'Quote or paraphrase the key verse or saying.', 'Say the lesson God or the Prophet is teaching.', 'Connect it to daily life: honesty, kindness, justice, patience.', 'Answer exactly what was asked: story, lesson, or both.'],
  Economics: ['Define the term first. Definitions are free marks.', 'Draw or picture the curve: which way does it slope, and why?', 'State the law: when this rises, that falls (or rises).', 'Give a real Nigerian example: fuel, food prices, transport.', 'Separate short-run from long-run effects if the question asks.'],
  Accounting: ['Ask: which two accounts are affected?', 'Decide debit and credit using double entry. Every debit needs a credit.', 'Put figures in the correct account, correct side, correct date order.', 'Balance the account and bring the balance down.', 'Check the accounting equation still balances: Assets = Capital + Liabilities.'],
  Commerce: ['Define the term in simple words first.', 'List the features or functions, one per line.', 'Give an everyday example: market, bank, insurance, transport.', 'State advantages and disadvantages if asked. Balance both sides.', 'Conclude with why it matters to buyers, sellers or the country.']
};
function related(n, count) {
  const same = TOPICS.filter(t => t.subject === n.subject && t.topic !== n.topic);
  return shuffled(same, hash(n.id + 'rel')).slice(0, count);
}
export function longNoteBody(n) {
  const rel = related(n, 5), steps = METHOD[n.subject] || METHOD.English;
  const first = n.simple.split('.')[0] + '.';
  const ex = [{ topic: n.topic, simple: n.simple, q: n.question, a: n.answer }, ...rel];
  let out = '## The big idea, very simply\n\n' + n.simple + '\n\nRead that again slowly. That one paragraph is the whole topic. Everything below is just that same idea, explained with examples until it sticks.\n\n> **One-line version:** ' + first + '\n\n**Today\'s angle — ' + n.title.split(' — ')[1] + ':** ' + n.tip + '\n';
  out += '\n## Step by step: how to attack any question on this\n\n' + steps.map((x, i) => (i + 1) + '. ' + x).join('\n') + '\n\nDo these steps in order, every time, even when the question looks easy. Easy questions are where careless marks die.\n';
  out += '\n## Worked examples (read the thinking, not just the answer)\n';
  ex.forEach((e, i) => {
    out += '\n### Example ' + (i + 1) + ': ' + e.topic + '\n\n**The idea:** ' + e.simple + '\n\n**Question:** ' + e.q + '\n\n**Think like this:** First, spot the keyword in the question — it tells you this is about ' + e.topic.toLowerCase() + '. Next, say the rule: "' + e.simple.split('.')[0] + '." Now apply that rule to exactly what the question gives you, nothing extra. Cross out any option that breaks the rule.\n\n**Answer:** ' + e.a + '\n\n**Why it works:** ' + e.a.split('—')[0].trim() + ' follows directly from the rule above. If your answer disagrees, you probably used a different rule — go back to the big idea and try again.\n';
  });
  out += '\n## Common traps (where students lose this mark)\n\n- **Rushing:** reading only half the question and answering what you expected, not what was asked.\n- **Keyword blindness:** missing the one word that changes everything — "not", "except", "always", "never".\n- **Half-rule:** remembering part of "' + first + '" and guessing the rest. Say the full rule before you answer.\n- **No checking:** never testing your answer back against the question. Ten seconds of checking saves the mark.\n';
  out += '\n## Quick recap\n\n- **Topic:** ' + n.topic + ' (' + n.subject + ')\n- **Rule:** ' + n.simple + '\n- **Method:** ' + steps[0] + ' ' + steps[2] + '\n- **Watch out for:** rushing and keyword blindness.\n\nClose this note and say the rule out loud from memory. If you can say it and give one example, you own this topic. If not, scroll up and read Example 1 again — that is normal, that is learning.\n';
  return out;
}
export function noteAsDyn(n) {
  const qs = [{ q: n.question, a: n.answer }, ...related(n, 4).map(t => ({ q: t.q, a: t.a }))];
  const keys = ['a', 'b', 'c', 'd'];
  const questions = qs.map((item, qi) => {
    const others = TOPICS.filter(t => t.subject === n.subject && t.a !== item.a);
    const wrong = shuffled(others, hash(n.id + 'w' + qi)).slice(0, 3).map(t => t.a);
    const opts = shuffled([item.a, ...wrong], hash(n.id + 'o' + qi));
    const q = { question: item.q, explanation: item.a };
    opts.forEach((o, i) => { q['option_' + keys[i]] = o; if (o === item.a) q.answer = keys[i]; });
    return q;
  });
  const practice = '\n\n---\n\n## Practice questions (try before you peek)\n\n' + qs.map((item, i) => (i + 1) + '. ' + item.q).join('\n') + '\n\n## Answers\n\n' + qs.map((item, i) => (i + 1) + '. **' + item.a + '**').join('\n') + '\n\nGot one wrong? That is the note doing its job. Re-read the worked example for that topic above, then take the short test below.';
  return { id: n.id, title: n.title, subject: n.subject, content: longNoteBody(n) + practice, questions, short_test_count: questions.length, auto: true, raw: n };
}
export function dailyNotes(subjects, count = 5, d = new Date()) {
  const pool = NOTES.filter(n => !subjects || !subjects.length || subjects.includes(n.subject));
  return shuffled(pool.length ? pool : NOTES, daySeed(d) * 7919 + 13).slice(0, count).map(noteAsDyn);
}

/* ---- 1000 daily plans ---- */
const ACTIONS = [
  (s, t, n, m) => n + ' ' + s + ' Qs: ' + t,
  (s, t, n, m) => 'Read note: ' + t + ' (' + s + ')',
  (s, t, n, m) => 'Revise ' + t + ' — 5 key points',
  (s, t, n, m) => m + '-min ' + s + ' drill: ' + t,
  (s, t, n, m) => 'Teach ' + t + ' out loud',
  (s, t, n, m) => 'Retry wrong ' + s + ' Qs (' + t + ')',
  (s, t, n, m) => '5 flashcards: ' + t,
  (s, t, n, m) => 'Past Qs: ' + n + ' ' + s + ' (' + t + ')',
  (s, t, n, m) => 'Speed round: ' + n + ' ' + s + ' Qs',
  (s, t, n, m) => 'One-page summary: ' + t
];
export const PLANS = Array.from({ length: 1000 }, (_, i) => {
  const r = rng(i * 31 + 7), tasks = [];
  const used = new Set();
  for (let k = 0; k < 4; k++) {
    let t; do { t = TOPICS[Math.floor(r() * TOPICS.length)]; } while (used.has(t.subject + t.topic));
    used.add(t.subject + t.topic);
    tasks.push({ label: ACTIONS[Math.floor(r() * ACTIONS.length)](t.subject, t.topic, [10, 15, 20, 25, 30][Math.floor(r() * 5)], [10, 15, 20, 30][Math.floor(r() * 4)]), subject: t.subject, topic: t.topic, points: 10 });
  }
  return { id: 'plan-' + i, tasks };
});
export function dailyPlan(subjects, d = new Date()) {
  const plan = PLANS[daySeed(d) % PLANS.length];
  if (!subjects || !subjects.length) return plan;
  const mine = plan.tasks.filter(t => subjects.includes(t.subject));
  if (mine.length >= 3) return { ...plan, tasks: mine };
  // top up with today's subjects so the plan always fits the student's combo
  const extra = shuffled(TOPICS.filter(t => subjects.includes(t.subject)), daySeed(d) * 104729)
    .slice(0, 4 - mine.length).map((t, i) => ({ label: ACTIONS[(daySeed(d) + i) % ACTIONS.length](t.subject, t.topic, 20, 15), subject: t.subject, topic: t.topic, points: 10 }));
  return { ...plan, tasks: [...mine, ...extra] };
}

/* ---- 500 weekly challenges ---- */
const CH = [
  ['tests', t => 'Finish ' + t + ' tests this week'],
  ['tests', t => 'Complete ' + t + ' practice sessions before Sunday'],
  ['notes', t => 'Read ' + t + ' notes this week'],
  ['notes', t => 'Unlock ' + t + ' note questions by reading'],
  ['both', t => 'Tests + notes: reach ' + t + ' total this week'],
  ['both', t => 'Grind week: ' + t + ' tests and notes combined']
];
export const CHALLENGES = Array.from({ length: 500 }, (_, i) => {
  const r = rng(i * 17 + 3), [metric, make] = CH[i % CH.length];
  const target = metric === 'both' ? 8 + Math.floor(r() * 18) : 3 + Math.floor(r() * 12);
  const subj = SUBJECTS11[i % SUBJECTS11.length];
  return { id: 'auto-ch-' + i, type: 'weekly', metric, target, points: target * 15,
    title: make(target) + (i % 3 === 0 ? ' — lean into ' + subj : ''), reward: (target * 15) + ' Stride Points' };
});
export function weeklyChallenge(d = new Date()) {
  const week = Math.floor(daySeed(d) / 7);
  return CHALLENGES[week % CHALLENGES.length];
}
export const COUNTS = { plans: PLANS.length, challenges: CHALLENGES.length, notes: NOTES.length };

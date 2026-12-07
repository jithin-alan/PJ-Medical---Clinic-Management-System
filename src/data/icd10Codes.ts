export interface Icd10Entry {
  code: string;
  description: string;
  category: string;
  keywords?: string;
}

export const ICD10_CODES: Icd10Entry[] = [
  // A - Infectious & Parasitic Diseases
  { code: 'A01.0', description: 'Typhoid fever', category: 'Infectious', keywords: 'enteric fever salmonella' },
  { code: 'A06.9', description: 'Amoebiasis, unspecified', category: 'Infectious', keywords: 'amebic dysentery' },
  { code: 'A09', description: 'Infectious gastroenteritis and colitis', category: 'Infectious', keywords: 'acute diarrhea loose stools GE' },
  { code: 'A15.0', description: 'Tuberculosis of lung', category: 'Infectious', keywords: 'pulmonary TB' },
  { code: 'A37.9', description: 'Whooping cough (Pertussis)', category: 'Infectious' },
  { code: 'A90', description: 'Dengue fever [classical dengue]', category: 'Infectious', keywords: 'viral hemorrhagic fever' },
  { code: 'A92.0', description: 'Chikungunya virus disease', category: 'Infectious', keywords: 'joint pain fever' },

  // B - Viral, Fungal & Other Infections
  { code: 'B01.9', description: 'Varicella (Chickenpox) without complication', category: 'Infectious' },
  { code: 'B02.9', description: 'Zoster (Herpes zoster / Shingles)', category: 'Infectious' },
  { code: 'B05.9', description: 'Measles without complication', category: 'Infectious' },
  { code: 'B15.9', description: 'Hepatitis A without hepatic coma', category: 'Infectious', keywords: 'jaundice viral hepatitis' },
  { code: 'B18.1', description: 'Chronic viral hepatitis B', category: 'Infectious' },
  { code: 'B26.9', description: 'Mumps without complication', category: 'Infectious', keywords: 'parotitis' },
  { code: 'B34.9', description: 'Viral infection, unspecified (Viral fever)', category: 'Infectious', keywords: 'viral pyrexia' },
  { code: 'B35.3', description: 'Tinea pedis (Athlete\'s foot)', category: 'Dermatology', keywords: 'fungal infection' },
  { code: 'B35.4', description: 'Tinea corporis (Ringworm)', category: 'Dermatology', keywords: 'fungal infection' },
  { code: 'B35.6', description: 'Tinea cruris (Jock itch)', category: 'Dermatology', keywords: 'fungal infection' },
  { code: 'B37.0', description: 'Candidal stomatitis (Oral thrush)', category: 'Infectious', keywords: 'candida mouth' },
  { code: 'B50.9', description: 'Plasmodium falciparum malaria', category: 'Infectious', keywords: 'malaria' },
  { code: 'B54', description: 'Unspecified malaria', category: 'Infectious' },
  { code: 'B80', description: 'Enterobiasis (Pinworm infection)', category: 'Infectious', keywords: 'worms helminth' },
  { code: 'B82.9', description: 'Intestinal parasitism, unspecified', category: 'Infectious', keywords: 'worm infestation deworming' },
  { code: 'B86', description: 'Scabies', category: 'Dermatology', keywords: 'itch mite' },

  // D - Blood & Immune
  { code: 'D50.9', description: 'Iron deficiency anemia, unspecified', category: 'Haematology', keywords: 'anaemia low hb' },
  { code: 'D51.9', description: 'Vitamin B12 deficiency anemia', category: 'Haematology', keywords: 'megaloblastic anemia' },
  { code: 'D64.9', description: 'Anemia, unspecified', category: 'Haematology', keywords: 'anaemia pallor' },
  { code: 'D69.6', description: 'Thrombocytopenia, unspecified', category: 'Haematology', keywords: 'low platelets' },

  // E - Endocrine, Nutritional & Metabolic
  { code: 'E03.9', description: 'Hypothyroidism, unspecified', category: 'Endocrine', keywords: 'thyroid high tsh' },
  { code: 'E05.9', description: 'Hyperthyroidism / Thyrotoxicosis', category: 'Endocrine', keywords: 'thyroid low tsh' },
  { code: 'E10.9', description: 'Type 1 diabetes mellitus without complications', category: 'Endocrine', keywords: 'insulin dependent DM' },
  { code: 'E11.9', description: 'Type 2 diabetes mellitus without complications', category: 'Endocrine', keywords: 'T2DM blood sugar diabetes' },
  { code: 'E11.65', description: 'Type 2 diabetes mellitus with hyperglycemia', category: 'Endocrine', keywords: 'uncontrolled diabetes' },
  { code: 'E16.2', description: 'Hypoglycemia, unspecified', category: 'Endocrine', keywords: 'low blood sugar' },
  { code: 'E55.9', description: 'Vitamin D deficiency, unspecified', category: 'Metabolic', keywords: 'vit d deficiency' },
  { code: 'E66.9', description: 'Obesity, unspecified', category: 'Metabolic', keywords: 'overweight' },
  { code: 'E78.0', description: 'Pure hypercholesterolemia', category: 'Metabolic', keywords: 'high cholesterol' },
  { code: 'E78.5', description: 'Hyperlipidemia / Dyslipidemia, unspecified', category: 'Metabolic', keywords: 'lipids triglycerides' },
  { code: 'E79.0', description: 'Hyperuricemia without arthritis', category: 'Metabolic', keywords: 'high uric acid' },
  { code: 'E86.0', description: 'Dehydration', category: 'Metabolic', keywords: 'volume depletion' },

  // F - Mental & Behavioral
  { code: 'F32.9', description: 'Depressive episode, unspecified', category: 'Psychiatry', keywords: 'depression low mood' },
  { code: 'F41.1', description: 'Generalized anxiety disorder', category: 'Psychiatry', keywords: 'anxiety panic' },
  { code: 'F41.9', description: 'Anxiety disorder, unspecified', category: 'Psychiatry' },
  { code: 'F51.01', description: 'Primary insomnia', category: 'Psychiatry', keywords: 'sleep disorder sleeplessness' },

  // G - Nervous System
  { code: 'G40.9', description: 'Epilepsy / Seizure disorder, unspecified', category: 'Neurology', keywords: 'fits convulsions' },
  { code: 'G43.9', description: 'Migraine, unspecified', category: 'Neurology', keywords: 'headache unilateral' },
  { code: 'G44.2', description: 'Tension-type headache', category: 'Neurology', keywords: 'stress headache' },
  { code: 'G47.0', description: 'Insomnia / Disorders of sleep', category: 'Neurology' },
  { code: 'G51.0', description: 'Bell\'s palsy (Facial palsy)', category: 'Neurology' },
  { code: 'G62.9', description: 'Peripheral neuropathy, unspecified', category: 'Neurology', keywords: 'tingling numbness' },

  // H - Eye & Ear
  { code: 'H00.0', description: 'Hordeolum (Stye)', category: 'Ophthalmology', keywords: 'eyelid swelling' },
  { code: 'H10.1', description: 'Acute atopic / allergic conjunctivitis', category: 'Ophthalmology', keywords: 'red eye itching' },
  { code: 'H10.9', description: 'Conjunctivitis, unspecified', category: 'Ophthalmology', keywords: 'pink eye red eye' },
  { code: 'H60.9', description: 'Otitis externa, unspecified', category: 'ENT', keywords: 'ear canal infection swimmer ear' },
  { code: 'H61.2', description: 'Impacted cerumen (Ear wax)', category: 'ENT', keywords: 'earwax blockage' },
  { code: 'H65.9', description: 'Nonsuppurative otitis media', category: 'ENT', keywords: 'ear pain middle ear' },
  { code: 'H66.9', description: 'Otitis media, unspecified (Acute ear infection)', category: 'ENT', keywords: 'ASOM earache' },
  { code: 'H81.1', description: 'Benign paroxysmal positional vertigo (BPPV)', category: 'ENT', keywords: 'giddiness spinning' },

  // I - Circulatory System
  { code: 'I10', description: 'Essential (primary) hypertension', category: 'Cardiology', keywords: 'high BP hypertension HTN' },
  { code: 'I20.9', description: 'Angina pectoris, unspecified', category: 'Cardiology', keywords: 'chest pain' },
  { code: 'I25.9', description: 'Chronic ischemic heart disease', category: 'Cardiology', keywords: 'CAD coronary artery disease' },
  { code: 'I48.91', description: 'Atrial fibrillation, unspecified', category: 'Cardiology', keywords: 'AF arrhythmia' },
  { code: 'I64', description: 'Stroke / Cerebrovascular accident (CVA)', category: 'Neurology' },
  { code: 'I84.9', description: 'Hemorrhoids, unspecified (Piles)', category: 'Surgery', keywords: 'piles bleeding per rectum' },
  { code: 'I95.9', description: 'Hypotension, unspecified', category: 'Cardiology', keywords: 'low BP' },

  // J - Respiratory System (High frequency OP)
  { code: 'J00', description: 'Acute nasopharyngitis [Common cold]', category: 'Respiratory', keywords: 'coryza runny nose URI' },
  { code: 'J01.9', description: 'Acute sinusitis, unspecified', category: 'ENT', keywords: 'sinus headache nasal block' },
  { code: 'J02.9', description: 'Acute pharyngitis, unspecified', category: 'ENT', keywords: 'sore throat throat pain' },
  { code: 'J03.9', description: 'Acute tonsillitis, unspecified', category: 'ENT', keywords: 'tonsils sore throat' },
  { code: 'J04.0', description: 'Acute laryngitis', category: 'ENT', keywords: 'hoarseness voice loss' },
  { code: 'J05.0', description: 'Acute obstructive laryngitis [Croup]', category: 'Pediatrics', keywords: 'barking cough' },
  { code: 'J06.9', description: 'Acute upper respiratory infection (URTI)', category: 'Respiratory', keywords: 'URI cold cough URTI' },
  { code: 'J11.1', description: 'Influenza with other respiratory manifestations', category: 'Respiratory', keywords: 'flu' },
  { code: 'J18.9', description: 'Pneumonia, unspecified organism', category: 'Respiratory', keywords: 'LRTI chest infection' },
  { code: 'J20.9', description: 'Acute bronchitis, unspecified', category: 'Respiratory', keywords: 'productive cough chest congestion' },
  { code: 'J21.9', description: 'Acute bronchiolitis, unspecified', category: 'Pediatrics', keywords: 'wheezing infant' },
  { code: 'J22', description: 'Unspecified acute lower respiratory infection (LRTI)', category: 'Respiratory', keywords: 'LRTI' },
  { code: 'J30.4', description: 'Allergic rhinitis, unspecified', category: 'ENT', keywords: 'sneezing nasal allergy' },
  { code: 'J32.9', description: 'Chronic sinusitis, unspecified', category: 'ENT' },
  { code: 'J44.9', description: 'Chronic obstructive pulmonary disease (COPD)', category: 'Respiratory', keywords: 'emphysema chronic bronchitis' },
  { code: 'J45.901', description: 'Unspecified asthma with (acute) exacerbation', category: 'Respiratory', keywords: 'acute wheezing bronchospasm' },
  { code: 'J45.909', description: 'Bronchial asthma, uncomplicated', category: 'Respiratory', keywords: 'asthma wheezing' },

  // K - Digestive System
  { code: 'K02.9', description: 'Dental caries, unspecified', category: 'Dental', keywords: 'toothache cavity' },
  { code: 'K05.0', description: 'Acute gingivitis', category: 'Dental', keywords: 'gum bleeding' },
  { code: 'K12.0', description: 'Recurrent oral aphthae (Mouth ulcer)', category: 'Oral', keywords: 'aphthous stomatitis ulcer' },
  { code: 'K21.9', description: 'Gastro-esophageal reflux disease (GERD)', category: 'Gastro', keywords: 'acidity heartburn reflux' },
  { code: 'K25.9', description: 'Gastric ulcer, unspecified', category: 'Gastro', keywords: 'peptic ulcer' },
  { code: 'K29.7', description: 'Gastritis, unspecified', category: 'Gastro', keywords: 'APD epigastric pain acidity' },
  { code: 'K30', description: 'Functional dyspepsia', category: 'Gastro', keywords: 'indigestion bloating gas' },
  { code: 'K35.80', description: 'Acute appendicitis, unspecified', category: 'Surgery', keywords: 'RIF pain' },
  { code: 'K40.90', description: 'Inguinal hernia without obstruction', category: 'Surgery' },
  { code: 'K52.9', description: 'Noninfective gastroenteritis and colitis', category: 'Gastro', keywords: 'vomiting diarrhea' },
  { code: 'K58.9', description: 'Irritable bowel syndrome (IBS)', category: 'Gastro' },
  { code: 'K59.0', description: 'Constipation', category: 'Gastro', keywords: 'hard stools' },
  { code: 'K60.2', description: 'Anal fissure, unspecified', category: 'Surgery', keywords: 'painful defecation' },
  { code: 'K76.0', description: 'Fatty (change of) liver', category: 'Gastro', keywords: 'NAFLD fatty liver' },
  { code: 'K80.20', description: 'Calculus of gallbladder (Cholelithiasis)', category: 'Surgery', keywords: 'gallstone' },

  // L - Skin & Subcutaneous Tissue
  { code: 'L01.0', description: 'Impetigo', category: 'Dermatology', keywords: 'skin infection' },
  { code: 'L02.91', description: 'Cutaneous abscess (Boil / Furuncle)', category: 'Dermatology', keywords: 'pus boil' },
  { code: 'L03.90', description: 'Cellulitis, unspecified', category: 'Dermatology', keywords: 'skin swelling infection' },
  { code: 'L20.9', description: 'Atopic dermatitis (Eczema)', category: 'Dermatology', keywords: 'itching dry skin' },
  { code: 'L23.9', description: 'Allergic contact dermatitis', category: 'Dermatology', keywords: 'skin rash allergy' },
  { code: 'L30.9', description: 'Dermatitis, unspecified', category: 'Dermatology', keywords: 'eczema rash' },
  { code: 'L50.9', description: 'Urticaria, unspecified (Hives)', category: 'Dermatology', keywords: 'wheals allergic rash itching' },
  { code: 'L60.0', description: 'Ingrowing nail', category: 'Surgery', keywords: 'nail paronychia' },
  { code: 'L70.0', description: 'Acne vulgaris', category: 'Dermatology', keywords: 'pimples' },

  // M - Musculoskeletal & Connective Tissue
  { code: 'M10.9', description: 'Gout, unspecified', category: 'Ortho', keywords: 'uric acid joint swelling' },
  { code: 'M17.9', description: 'Osteoarthritis of knee, unspecified', category: 'Ortho', keywords: 'knee pain OA' },
  { code: 'M19.90', description: 'Osteoarthritis, unspecified site', category: 'Ortho', keywords: 'joint degeneration' },
  { code: 'M25.50', description: 'Pain in joint (Arthralgia)', category: 'Ortho', keywords: 'joint pain' },
  { code: 'M47.812', description: 'Cervical spondylosis', category: 'Ortho', keywords: 'neck pain' },
  { code: 'M54.2', description: 'Cervicalgia (Neck pain)', category: 'Ortho', keywords: 'neck stiffness' },
  { code: 'M54.3', description: 'Sciatica', category: 'Ortho', keywords: 'radiculopathy leg pain' },
  { code: 'M54.5', description: 'Low back pain (Lumbago)', category: 'Ortho', keywords: 'LBA backache' },
  { code: 'M62.830', description: 'Muscle spasm of back', category: 'Ortho', keywords: 'muscle catch' },
  { code: 'M75.0', description: 'Adhesive capsulitis of shoulder (Frozen shoulder)', category: 'Ortho' },
  { code: 'M77.1', description: 'Lateral epicondylitis (Tennis elbow)', category: 'Ortho' },
  { code: 'M77.3', description: 'Calcaneal spur (Heel spur / Plantar fasciitis)', category: 'Ortho', keywords: 'heel pain' },
  { code: 'M79.1', description: 'Myalgia (Muscle pain / Body ache)', category: 'Ortho', keywords: 'body ache' },

  // N - Genitourinary System
  { code: 'N20.0', description: 'Calculus of kidney (Renal stone / Nephrolithiasis)', category: 'Urology', keywords: 'kidney stone renal colic' },
  { code: 'N23', description: 'Unspecified renal colic', category: 'Urology', keywords: 'loin to groin pain' },
  { code: 'N30.0', description: 'Acute cystitis', category: 'Urology', keywords: 'bladder infection dysuria' },
  { code: 'N39.0', description: 'Urinary tract infection (UTI), site not specified', category: 'Urology', keywords: 'burning micturition UTI' },
  { code: 'N40.0', description: 'Benign prostatic hyperplasia (BPH)', category: 'Urology', keywords: 'prostate urinary retention' },
  { code: 'N76.0', description: 'Acute vaginitis / Candidal vulvovaginitis', category: 'Gynecology', keywords: 'white discharge itching' },
  { code: 'N92.0', description: 'Excessive and frequent menstruation (Menorrhagia)', category: 'Gynecology', keywords: 'heavy periods' },
  { code: 'N94.6', description: 'Dysmenorrhea, unspecified', category: 'Gynecology', keywords: 'period cramps menstrual pain' },

  // O - Pregnancy & Antenatal
  { code: 'O21.0', description: 'Mild hyperemesis gravidarum', category: 'Obstetrics', keywords: 'pregnancy vomiting morning sickness' },
  { code: 'Z34.9', description: 'Supervision of normal pregnancy (Antenatal checkup)', category: 'Obstetrics', keywords: 'ANC checkup' },

  // Q - Congenital (common)
  { code: 'Q53.9', description: 'Undescended testicle, unspecified', category: 'Pediatrics' },

  // R - Symptoms, Signs & Abnormal Findings
  { code: 'R05', description: 'Cough', category: 'Symptoms', keywords: 'dry cough wet cough' },
  { code: 'R06.02', description: 'Shortness of breath (Dyspnea)', category: 'Symptoms', keywords: 'breathlessness SOB' },
  { code: 'R07.9', description: 'Chest pain, unspecified', category: 'Symptoms' },
  { code: 'R10.13', description: 'Epigastric pain', category: 'Symptoms', keywords: 'upper stomach pain' },
  { code: 'R10.9', description: 'Unspecified abdominal pain', category: 'Symptoms', keywords: 'stomach ache tummy pain' },
  { code: 'R11.2', description: 'Nausea with vomiting, unspecified', category: 'Symptoms', keywords: 'emesis' },
  { code: 'R17', description: 'Unspecified jaundice', category: 'Symptoms', keywords: 'icterus yellow eyes' },
  { code: 'R21', description: 'Rash and other nonspecific skin eruption', category: 'Symptoms' },
  { code: 'R42', description: 'Dizziness and giddiness (Vertigo)', category: 'Symptoms', keywords: 'vertigo reeling' },
  { code: 'R50.9', description: 'Fever, unspecified (Pyrexia)', category: 'Symptoms', keywords: 'PUO high temperature fever' },
  { code: 'R51', description: 'Headache', category: 'Symptoms', keywords: 'cephalgia' },
  { code: 'R53.83', description: 'Fatigue / Generalized weakness', category: 'Symptoms', keywords: 'malaise tiredness lethargy' },

  // S & T - Injury, Trauma & Burns
  { code: 'S00.9', description: 'Superficial injury of head', category: 'Trauma', keywords: 'abrasion scalp laceration' },
  { code: 'S61.0', description: 'Open wound of finger (Cut injury)', category: 'Trauma', keywords: 'laceration suture dressing' },
  { code: 'S93.4', description: 'Sprain of ankle', category: 'Trauma', keywords: 'twisted ankle ligament sprain' },
  { code: 'T14.90', description: 'Injury, unspecified (Minor trauma)', category: 'Trauma', keywords: 'wound dressing' },
  { code: 'T30.0', description: 'Burn of unspecified body region', category: 'Trauma', keywords: 'scald minor burn' },
  { code: 'T78.40', description: 'Allergy, unspecified', category: 'Allergy', keywords: 'allergic reaction hypersensitivity' },

  // Z - Health Status, Checkups & Immunization
  { code: 'Z00.00', description: 'Encounter for general adult medical examination', category: 'Preventive', keywords: 'health checkup fitness' },
  { code: 'Z00.129', description: 'Encounter for routine child health examination', category: 'Pediatrics', keywords: 'growth check well baby' },
  { code: 'Z23', description: 'Encounter for immunization / vaccination', category: 'Preventive', keywords: 'vaccine injection TT rabies' },
  { code: 'Z48.01', description: 'Encounter for change or removal of surgical wound dressing', category: 'Follow-up', keywords: 'dressing suture removal' },
];

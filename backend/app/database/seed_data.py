from sqlalchemy.orm import Session
from app.models.user import User
from app.models.drug import Drug
from app.models.clinical_trial import ClinicalTrial
from app.models.biomarker import Biomarker
from app.models.regulatory import RegulatoryRecord
from app.core.security import get_password_hash

def seed_database(db: Session):
    # 1. Seed Demo Researcher User if not present
    existing_user = db.query(User).filter(User.email == "researcher@pharmaos.ai").first()
    if not existing_user:
        demo_user = User(
            name="Dr. Elena Vance",
            email="researcher@pharmaos.ai",
            password_hash=get_password_hash("password123"),
            role="Clinical Researcher"
        )
        db.add(demo_user)
        db.commit()

    # 2. Seed Core Pharmaceutical Drugs
    drugs_data = [
        {
            "name": "Pembrolizumab",
            "generic_name": "pembrolizumab",
            "brand_name": "Keytruda",
            "drug_class": "PD-1 Blocking Humanized Monoclonal Antibody",
            "mechanism": "Binds to PD-1 receptor and blocks its interaction with PD-L1 and PD-L2, releasing PD-1 pathway-mediated inhibition of antitumor immune response.",
            "indication": "Melanoma, Non-Small Cell Lung Cancer (NSCLC), Head and Neck Squamous Cell Cancer, Classical Hodgkin Lymphoma, Urothelial Carcinoma.",
            "approval_status": "Approved",
            "molecular_formula": "C6504H10004N1716O2036S46",
            "molecular_weight": 149000.0,
            "smiles": "C6504H10004N1716O2036S46",
            "log_p": 0.5,
            "tpsa": 450.0,
            "h_donors": 12,
            "h_acceptors": 24,
            "rotatable_bonds": 20,
            "dosage": "200 mg every 3 weeks or 400 mg every 6 weeks administered as an intravenous infusion over 30 minutes.",
            "side_effects": "Immune-mediated pneumonitis, colitis, hepatitis, endocrinopathies, nephritis, fatigue, musculoskeletal pain, rash, diarrhea.",
            "drug_interactions": "Systemic corticosteroids or immunosuppressants before starting Keytruda may interfere with pharmacodynamic activity.",
            "contraindications": "None listed in official FDA package insert.",
            "source": "FDA Approved NDA / RxNorm"
        },
        {
            "name": "Sotorasib",
            "generic_name": "sotorasib",
            "brand_name": "Lumakras",
            "drug_class": "KRAS G12C Covalent Inhibitor",
            "mechanism": "Selectively and irreversibly binds to the switch-II pocket of GDP-bound KRAS G12C, locking it in an inactive state and inhibiting downstream oncogenic signaling.",
            "indication": "Locally advanced or metastatic non-small cell lung cancer (NSCLC) with KRAS G12C mutation in adult patients who have received at least one prior systemic therapy.",
            "approval_status": "Approved",
            "molecular_formula": "C30H30F2N6O3",
            "molecular_weight": 560.60,
            "smiles": "CC1=C(C=C(C(=C1)F)C2=NC3=C(C(=O)N2)N=C(N=C3NC4=CC(=C(C=C4)F)O)N5CCN(CC5)C(=O)C=C)F",
            "log_p": 2.85,
            "tpsa": 113.80,
            "h_donors": 2,
            "h_acceptors": 9,
            "rotatable_bonds": 5,
            "dosage": "960 mg orally once daily with or without food until disease progression or unacceptable toxicity.",
            "side_effects": "Diarrhea, musculoskeletal pain, nausea, fatigue, hepatotoxicity (elevated AST/ALT), cough, dyspnea, interstitial lung disease.",
            "drug_interactions": "Avoid coadministration with proton pump inhibitors and H2 receptor antagonists. Strong CYP3A4 inducers decrease sotorasib exposure.",
            "contraindications": "Hypersensitivity to sotorasib or any excipients.",
            "source": "FDA Accelerated Approval NDA 214665"
        },
        {
            "name": "Adagrasib",
            "generic_name": "adagrasib",
            "brand_name": "Krazati",
            "drug_class": "KRAS G12C Covalent Inhibitor",
            "mechanism": "Potent covalent inhibitor of KRAS G12C harboring favorable pharmacokinetic properties including sustained exposure and blood-brain barrier penetration.",
            "indication": "Adult patients with KRAS G12C-mutated locally advanced or metastatic NSCLC who received prior systemic therapy; colorectal cancer in combination with cetuximab.",
            "approval_status": "Approved",
            "molecular_formula": "C32H35Cl2FN6O2",
            "molecular_weight": 604.55,
            "smiles": "CC1=NC2=C(C(=N1)N3CCN(CC3)C(=O)C=C)C(=O)N(C2=O)C4=CC(=CC=C4Cl)Cl",
            "log_p": 3.75,
            "tpsa": 94.60,
            "h_donors": 1,
            "h_acceptors": 8,
            "rotatable_bonds": 4,
            "dosage": "600 mg orally twice daily taken with or without food.",
            "side_effects": "Nausea, diarrhea, vomiting, fatigue, musculoskeletal pain, hepatotoxicity, renal impairment, QTc prolongation.",
            "drug_interactions": "Strong CYP3A4 inhibitors increase adagrasib concentrations. Avoid concomitant strong CYP3A4 inducers.",
            "contraindications": "None listed in prescribing information.",
            "source": "FDA Accelerated Approval NDA 216340"
        },
        {
            "name": "Metformin",
            "generic_name": "metformin hydrochloride",
            "brand_name": "Glucophage",
            "drug_class": "Biguanide Antihyperglycemic Agent",
            "mechanism": "Decreases hepatic glucose production, decreases intestinal absorption of glucose, and improves insulin sensitivity by increasing peripheral glucose uptake and utilization.",
            "indication": "Type 2 Diabetes Mellitus in adults and children 10 years and older; off-label investigation in polycystic ovary syndrome (PCOS) and metabolic longevity.",
            "approval_status": "Approved",
            "molecular_formula": "C4H11N5",
            "molecular_weight": 129.16,
            "smiles": "CN(C)C(=N)NC(=N)N",
            "log_p": -1.43,
            "tpsa": 91.50,
            "h_donors": 4,
            "h_acceptors": 5,
            "rotatable_bonds": 2,
            "dosage": "Initial dose 500 mg orally twice daily or 850 mg once daily with meals, titrating to maximum 2550 mg daily.",
            "side_effects": "Diarrhea, nausea, vomiting, flatulence, abdominal discomfort, indigestion, asthenia, Vitamin B12 deficiency.",
            "drug_interactions": "Cationic drugs (e.g., cimetidine) excreted by renal tubular secretion may increase metformin levels.",
            "contraindications": "Severe renal impairment (eGFR below 30 mL/min/1.73 m²), known acute or chronic metabolic acidosis.",
            "source": "FDA Approved NDA 020357 / RxNorm"
        },
        {
            "name": "Aspirin",
            "generic_name": "acetylsalicylic acid",
            "brand_name": "Bayer Aspirin",
            "drug_class": "Nonsteroidal Anti-inflammatory Drug (NSAID) / Antiplatelet",
            "mechanism": "Irreversibly inhibits cyclooxygenase-1 (COX-1) and modifies cyclooxygenase-2 (COX-2), blocking thromboxane A2 synthesis in platelets and suppressing platelet aggregation.",
            "indication": "Secondary prevention of cardiovascular and cerebrovascular ischemic events, acute coronary syndromes, mild to moderate analgesia, pyrexia.",
            "approval_status": "Approved",
            "molecular_formula": "C9H8O4",
            "molecular_weight": 180.16,
            "smiles": "CC(=O)OC1=CC=CC=C1C(=O)O",
            "log_p": 1.19,
            "tpsa": 63.60,
            "h_donors": 1,
            "h_acceptors": 4,
            "rotatable_bonds": 3,
            "dosage": "Antiplatelet: 75 mg - 100 mg orally once daily. Analgesic: 325 mg - 650 mg every 4 to 6 hours as needed.",
            "side_effects": "Gastric mucosal irritation, GI bleeding, ulceration, tinnitus at supratherapeutic doses, hypersensitivity bronchospasm.",
            "drug_interactions": "Anticoagulants (warfarin, DOACs) potentiate major bleeding risk; NSAIDs can antagonize irreversible antiplatelet inhibition.",
            "contraindications": "Known aspirin-induced asthma, active peptic ulcer disease, children with viral infection (Reye's syndrome risk).",
            "source": "FDA Monograph / RxNorm"
        },
        {
            "name": "Osimertinib",
            "generic_name": "osimertinib mesylate",
            "brand_name": "Tagrisso",
            "drug_class": "Third-Generation Epidermal Growth Factor Receptor (EGFR) TKI",
            "mechanism": "Irreversible inhibitor of EGFR sensitizing (Ex19del, L858R) and resistance (T790M) mutations with high selectivity over wild-type EGFR and excellent CNS penetrance.",
            "indication": "First-line treatment of metastatic EGFR-mutated NSCLC; adjuvant treatment following resection; T790M mutation-positive NSCLC progressing on prior TKI.",
            "approval_status": "Approved",
            "molecular_formula": "C28H35N7O2",
            "molecular_weight": 499.62,
            "smiles": "CN1CCN(CC1)C2=CC(=C(C=C2NC(=O)C=C)NC3=NC(=NC=C3)C4=CN(C5=CC=CC=C54)C)OC",
            "log_p": 2.90,
            "tpsa": 78.40,
            "h_donors": 2,
            "h_acceptors": 7,
            "rotatable_bonds": 5,
            "dosage": "80 mg orally once daily with or without food until disease progression or unacceptable toxicity.",
            "side_effects": "Diarrhea, rash, dry skin, nail toxicity, stomatitis, fatigue, interstitial lung disease, QTc prolongation, cardiomyopathy.",
            "drug_interactions": "Avoid concomitant administration with strong CYP3A inducers (e.g., rifampin, St. John's Wort).",
            "contraindications": "None listed in official FDA package insert.",
            "source": "FDA NDA 208065"
        },
        {
            "name": "Trastuzumab",
            "generic_name": "trastuzumab",
            "brand_name": "Herceptin",
            "drug_class": "HER2/neu Receptor Antagonist Humanized IgG1 Monoclonal Antibody",
            "mechanism": "Binds specifically to domain IV of the extracellular segment of HER2, inhibiting ligand-independent HER2 signaling and mediating antibody-dependent cellular cytotoxicity (ADCC).",
            "indication": "Adjuvant and metastatic HER2-overexpressing breast cancer; metastatic HER2-positive gastric or gastroesophageal junction adenocarcinoma.",
            "approval_status": "Approved",
            "molecular_formula": "C6470H10012N1726O2013S42",
            "molecular_weight": 145531.0,
            "smiles": "C6470H10012N1726O2013S42",
            "log_p": 0.40,
            "tpsa": 420.0,
            "h_donors": 14,
            "h_acceptors": 26,
            "rotatable_bonds": 18,
            "dosage": "Loading dose 8 mg/kg IV over 90 min, then 6 mg/kg IV over 30 min every 3 weeks.",
            "side_effects": "Cardiomyopathy (decreased LVEF), infusion reactions, embryo-fetal toxicity, pulmonary toxicity, neutropenia.",
            "drug_interactions": "Concurrent anthracycline therapy markedly potentiates cumulative cardiotoxicity.",
            "contraindications": "No contraindications listed; boxed warning for left ventricular dysfunction.",
            "source": "FDA Biologics BLA 103792"
        },
        {
            "name": "Atorvastatin",
            "generic_name": "atorvastatin calcium",
            "brand_name": "Lipitor",
            "drug_class": "HMG-CoA Reductase Inhibitor (Statin)",
            "mechanism": "Selectively and competitively inhibits HMG-CoA reductase, the rate-limiting enzyme converting HMG-CoA to mevalonate, upregulating hepatic LDL receptors.",
            "indication": "Primary hypercholesterolemia, dyslipidemia, prevention of cardiovascular events in coronary heart disease.",
            "approval_status": "Approved",
            "molecular_formula": "C33H35FN2O5",
            "molecular_weight": 558.64,
            "smiles": "CC(C)C1=C(C(=C(N1CCC(CC(CC(=O)O)O)O)C2=CC=C(C=C2)F)C3=CC=CC=C3)C(=O)NC4=CC=CC=C4",
            "log_p": 5.70,
            "tpsa": 111.79,
            "h_donors": 4,
            "h_acceptors": 6,
            "rotatable_bonds": 11,
            "dosage": "10 mg to 80 mg orally once daily at any time of day, with or without food.",
            "side_effects": "Myalgia, arthralgia, nasopharyngitis, dyspepsia, asymptomatic transaminase elevations, rare rhabdomyolysis.",
            "drug_interactions": "Strong CYP3A4 inhibitors (clarithromycin, itraconazole) increase atorvastatin serum concentrations.",
            "contraindications": "Active liver disease, unexplained persistent elevations in hepatic transaminases.",
            "source": "FDA NDA 020702 / RxNorm"
        },
        {
            "name": "Ibuprofen",
            "generic_name": "ibuprofen",
            "brand_name": "Advil / Motrin",
            "drug_class": "Propionic Acid Derivative NSAID",
            "mechanism": "Nonselective reversible inhibition of cyclooxygenase enzymes (COX-1 and COX-2), reducing prostanoid biosynthesis.",
            "indication": "Mild to moderate pain, dysmenorrhea, osteoarthritis, rheumatoid arthritis, pyrexia.",
            "approval_status": "Approved",
            "molecular_formula": "C13H18O2",
            "molecular_weight": 206.28,
            "smiles": "CC(C)CC1=CC=C(C=C1)C(C)C(=O)O",
            "log_p": 3.50,
            "tpsa": 37.30,
            "h_donors": 1,
            "h_acceptors": 2,
            "rotatable_bonds": 4,
            "dosage": "200 mg to 800 mg orally every 6 to 8 hours as needed (maximum 3200 mg/day under medical supervision).",
            "side_effects": "Dyspepsia, GI ulceration, fluid retention, hypertension, renal impairment.",
            "drug_interactions": "Antihypertensive agents (ACE inhibitors, ARBs) can lose efficacy; nephrotoxicity risk with diuretics.",
            "contraindications": "Known hypersensitivity, coronary artery bypass graft (CABG) perioperative pain.",
            "source": "FDA Approved OTC / Rx / RxNorm"
        },
        {
            "name": "Lisinopril",
            "generic_name": "lisinopril",
            "brand_name": "Prinivil / Zestril",
            "drug_class": "Angiotensin-Converting Enzyme (ACE) Inhibitor",
            "mechanism": "Suppresses renin-angiotensin-aldosterone system by competitively inhibiting ACE, preventing conversion of angiotensin I to angiotensin II.",
            "indication": "Hypertension, heart failure, acute myocardial infarction within 24 hours.",
            "approval_status": "Approved",
            "molecular_formula": "C21H31N3O5",
            "molecular_weight": 405.49,
            "smiles": "C1CC(N(C1)C(=O)C(CCCCN)NC(CCC2=CC=CC=C2)C(=O)O)C(=O)O",
            "log_p": -0.80,
            "tpsa": 113.80,
            "h_donors": 4,
            "h_acceptors": 6,
            "rotatable_bonds": 10,
            "dosage": "Hypertension: Initial 10 mg orally once daily, titrating up to 40 mg once daily.",
            "side_effects": "Dry persistent cough, hypotension, hyperkalemia, dizziness, angioedema.",
            "drug_interactions": "Potassium-sparing diuretics and potassium supplements increase hyperkalemia risk.",
            "contraindications": "History of angioedema related to prior ACE inhibitor therapy, concomitant use of aliskiren in diabetics.",
            "source": "FDA NDA 019777"
        }
    ]

    for d in drugs_data:
        if not db.query(Drug).filter(Drug.name == d["name"]).first():
            db.add(Drug(**d))
    db.commit()

    # 3. Seed Clinical Trials
    trials_data = [
        {
            "nct_id": "NCT02578680",
            "title": "KEYNOTE-189: Study of Pembrolizumab in Combination With Chemotherapy in Advanced Non-Small Cell Lung Cancer",
            "phase": "Phase 3",
            "status": "COMPLETED",
            "condition": "Non-Small Cell Lung Cancer",
            "intervention": "Pembrolizumab + Pemetrexed + Carboplatin",
            "sponsor": "Merck Sharp & Dohme LLC",
            "enrollment": 616,
            "start_date": "2016-02-15",
            "completion_date": "2021-08-30",
            "study_design": "Randomized, Double-Blind, Placebo-Controlled Phase 3 Trial",
            "eligibility_criteria": "Inclusion: Untreated metastatic nonsquamous NSCLC, ECOG 0-1. Exclusion: EGFR/ALK aberrations.",
            "primary_outcomes": "Overall Survival (OS) and Progression-Free Survival (PFS)",
            "secondary_outcomes": "Objective Response Rate (ORR), Duration of Response (DoR)",
            "locations": "126 Medical Centers across USA, Canada, Europe, and Asia",
            "source_url": "https://clinicaltrials.gov/study/NCT02578680"
        },
        {
            "nct_id": "NCT04303780",
            "title": "CodeBreaK 200: A Study Comparing Sotorasib With Docetaxel in Patients With Advanced Non-Small Cell Lung Cancer With KRAS G12C Mutation",
            "phase": "Phase 3",
            "status": "COMPLETED",
            "condition": "KRAS G12C Mutant Non-Small Cell Lung Cancer",
            "intervention": "Sotorasib (Lumakras) 960 mg vs Docetaxel",
            "sponsor": "Amgen",
            "enrollment": 345,
            "start_date": "2020-06-04",
            "completion_date": "2023-04-18",
            "study_design": "Open-label, Randomized, Active-Controlled Phase 3 Trial",
            "eligibility_criteria": "Inclusion: Pathologically confirmed KRAS G12C mutation, prior platinum-based chemotherapy and checkpoint inhibitor.",
            "primary_outcomes": "Progression-Free Survival by Blinded Independent Central Review",
            "secondary_outcomes": "Overall Survival, Objective Response Rate, Patient-Reported Outcomes",
            "locations": "Global multi-center study across North America, Europe, and Japan",
            "source_url": "https://clinicaltrials.gov/study/NCT04303780"
        },
        {
            "nct_id": "NCT03785249",
            "title": "KRYSTAL-1: Phase 1/2 Study of MRTX849 (Adagrasib) in Patients With Cancer Having a KRAS G12C Mutation",
            "phase": "Phase 2",
            "status": "ACTIVE_NOT_RECRUITING",
            "condition": "Advanced Solid Tumors Harboring KRAS G12C",
            "intervention": "Adagrasib (Krazati) monotherapy and combinations",
            "sponsor": "Mirati Therapeutics / Bristol-Myers Squibb",
            "enrollment": 580,
            "start_date": "2019-01-22",
            "completion_date": "2025-12-31",
            "study_design": "Non-Randomized, Open-Label Dose Escalation & Expansion",
            "eligibility_criteria": "Histologically confirmed solid tumor with KRAS G12C mutation, measurable disease by RECIST 1.1.",
            "primary_outcomes": "Maximum Tolerated Dose, Objective Response Rate",
            "secondary_outcomes": "Disease Control Rate, Duration of Response, CNS Intracranial Activity",
            "locations": "United States, Canada, Europe",
            "source_url": "https://clinicaltrials.gov/study/NCT03785249"
        },
        {
            "nct_id": "NCT02296125",
            "title": "FLAURA: Phase III Study of Osimertinib vs Standard of Care EGFR-TKI as First-line Treatment in EGFR-Mutated Advanced NSCLC",
            "phase": "Phase 3",
            "status": "COMPLETED",
            "condition": "EGFR-Mutated Non-Small Cell Lung Cancer",
            "intervention": "Osimertinib 80 mg vs Gefitinib 250 mg or Erlotinib 150 mg",
            "sponsor": "AstraZeneca",
            "enrollment": 556,
            "start_date": "2014-12-18",
            "completion_date": "2019-11-20",
            "study_design": "Double-blind, Randomized, Active-Controlled Global Phase 3",
            "eligibility_criteria": "Inclusion: Treatment-naive locally advanced or metastatic NSCLC with Ex19del or L858R EGFR mutations.",
            "primary_outcomes": "Progression-Free Survival by Investigator Assessment",
            "secondary_outcomes": "Overall Survival, CNS Progression-Free Survival",
            "locations": "International Study (29 countries)",
            "source_url": "https://clinicaltrials.gov/study/NCT02296125"
        },
        {
            "nct_id": "NCT02000622",
            "title": "OlympiAD: Assessment of the Efficacy and Safety of Olaparib Monotherapy Versus Physicians Choice Chemotherapy in Germline BRCA-Mutated HER2-Negative Metastatic Breast Cancer",
            "phase": "Phase 3",
            "status": "COMPLETED",
            "condition": "BRCA-Mutated Metastatic Breast Cancer",
            "intervention": "Olaparib Tablets vs Standard Chemotherapy (Capecitabine, Eribulin, or Vinorelbine)",
            "sponsor": "AstraZeneca",
            "enrollment": 302,
            "start_date": "2014-04-10",
            "completion_date": "2020-03-15",
            "study_design": "Randomized, Open-Label, Active-Controlled Phase 3 Trial",
            "eligibility_criteria": "Documented germline BRCA1 or BRCA2 pathogenic mutation, HER2-negative metastatic breast cancer.",
            "primary_outcomes": "Progression-Free Survival assessed by BICR",
            "secondary_outcomes": "Overall Survival, Time to Second Progression (PFS2)",
            "locations": "19 countries globally",
            "source_url": "https://clinicaltrials.gov/study/NCT02000622"
        }
    ]

    for t in trials_data:
        if not db.query(ClinicalTrial).filter(ClinicalTrial.nct_id == t["nct_id"]).first():
            db.add(ClinicalTrial(**t))
    db.commit()

    # 4. Seed Biomarkers
    biomarkers_data = [
        {
            "name": "Breast Cancer Type 1 Susceptibility Protein",
            "gene_symbol": "BRCA1",
            "description": "Nuclear phosphoprotein that plays a central role in homologous recombination DNA repair, cell cycle checkpoint regulation, and genome stability.",
            "associated_disease": "Hereditary Breast and Ovarian Cancer, Prostate Cancer, Pancreatic Cancer",
            "clinical_significance": "Predictive biomarker for synthetic lethality response to PARP inhibitors (Olaparib, Niraparib) and platinum-based chemotherapy.",
            "evidence_level": "Level 1A",
            "clinical_relevance": 25.0,
            "evidence_quality": 20.0,
            "validation_strength": 20.0,
            "diagnostic_utility": 14.0,
            "therapeutic_association": 19.0,
            "score": 98.0,
            "methodology_note": "Multi-factor scientific index evaluating diagnostic, therapeutic, and clinical trial evidence strength. Not a medical prognosis.",
            "source": "ClinVar / OncoKB / PubMed"
        },
        {
            "name": "Breast Cancer Type 2 Susceptibility Protein",
            "gene_symbol": "BRCA2",
            "description": "Essential tumor suppressor that mediates Rad51 loading onto single-stranded DNA during homologous recombination double-strand break repair.",
            "associated_disease": "Breast Cancer, Ovarian Cancer, Pancreatic Ductal Carcinoma, Metastatic Castration-Resistant Prostate Cancer",
            "clinical_significance": "Confers high clinical sensitivity to PARP inhibitor therapeutics across multiple solid tumor indications.",
            "evidence_level": "Level 1A",
            "clinical_relevance": 24.5,
            "evidence_quality": 19.5,
            "validation_strength": 19.5,
            "diagnostic_utility": 14.0,
            "therapeutic_association": 18.5,
            "score": 96.0,
            "methodology_note": "Rigorous scoring framework across published Phase III trials and companion diagnostic validations.",
            "source": "ClinVar / OncoKB"
        },
        {
            "name": "Epidermal Growth Factor Receptor",
            "gene_symbol": "EGFR",
            "description": "Transmembrane receptor tyrosine kinase member of the ErbB family; activating mutations drive oncogenic signaling via MAPK and PI3K pathways.",
            "associated_disease": "Non-Small Cell Lung Cancer (Adenocarcinoma), Glioblastoma",
            "clinical_significance": "Definitive companion diagnostic target for 1st-, 2nd-, and 3rd-generation TKIs (Osimertinib, Erlotinib, Gefitinib, Afatinib).",
            "evidence_level": "Level 1A",
            "clinical_relevance": 25.0,
            "evidence_quality": 20.0,
            "validation_strength": 19.0,
            "diagnostic_utility": 15.0,
            "therapeutic_association": 18.0,
            "score": 97.0,
            "methodology_note": "Reflects NCCN guidelines Tier 1 level of evidence and mandatory molecular testing recommendation.",
            "source": "ClinVar / OncoKB / FDA Companion Diagnostic"
        },
        {
            "name": "Human Epidermal Growth Factor Receptor 2",
            "gene_symbol": "HER2",
            "description": "Orphan receptor tyrosine kinase encoded by ERBB2 gene; amplification/overexpression triggers potent constitutive cell proliferation and survival signaling.",
            "associated_disease": "Invasive Breast Carcinoma, Gastric/Gastroesophageal Junction Adenocarcinoma, Colorectal Cancer",
            "clinical_significance": "Predicts profound clinical benefit from HER2-targeted monoclonal antibodies (Trastuzumab, Pertuzumab) and antibody-drug conjugates (T-DXd, T-DM1).",
            "evidence_level": "Level 1A",
            "clinical_relevance": 25.0,
            "evidence_quality": 20.0,
            "validation_strength": 20.0,
            "diagnostic_utility": 15.0,
            "therapeutic_association": 19.0,
            "score": 99.0,
            "methodology_note": "Evaluated based on extensive ASCO/CAP guidelines and international clinical trial validation.",
            "source": "OncoKB / ASCO-CAP Guidelines"
        },
        {
            "name": "Kirsten Rat Sarcoma Viral Oncogene Homolog G12C",
            "gene_symbol": "KRAS",
            "description": "Small GTPase transducing extracellular growth factor signals; codon 12 cysteine mutation (G12C) creates an allosteric pocket accessible to covalent small molecule inhibitors.",
            "associated_disease": "Non-Small Cell Lung Cancer, Colorectal Adenocarcinoma, Pancreatic Cancer",
            "clinical_significance": "Biomarker of sensitivity to covalent switch-II KRAS G12C inhibitors (Sotorasib, Adagrasib).",
            "evidence_level": "Level 1A",
            "clinical_relevance": 24.0,
            "evidence_quality": 19.0,
            "validation_strength": 19.0,
            "diagnostic_utility": 14.0,
            "therapeutic_association": 18.0,
            "score": 94.0,
            "methodology_note": "Evaluated based on FDA accelerated approvals and Phase III confirmatory study endpoints.",
            "source": "OncoKB / AACR Project GENIE"
        },
        {
            "name": "Programmed Death-Ligand 1",
            "gene_symbol": "PD-L1",
            "description": "Immunosuppressive cell surface glycoprotein encoded by CD274 that interacts with PD-1 on activated T-lymphocytes to attenuate immune responses.",
            "associated_disease": "NSCLC, Urothelial Carcinoma, Triple-Negative Breast Cancer, Cervical Cancer",
            "clinical_significance": "Immunohistochemical expression (TPS / CPS scoring) guides treatment selection for immune checkpoint inhibitors (Pembrolizumab, Atezolizumab, Nivolumab).",
            "evidence_level": "Level 1A",
            "clinical_relevance": 24.0,
            "evidence_quality": 18.5,
            "validation_strength": 18.5,
            "diagnostic_utility": 14.5,
            "therapeutic_association": 17.5,
            "score": 93.0,
            "methodology_note": "Calculated using companion diagnostic clinical threshold data (22C3, SP142, SP263 assays).",
            "source": "FDA Biomarker Compendium / NCCN"
        },
        {
            "name": "Anaplastic Lymphoma Receptor Tyrosine Kinase",
            "gene_symbol": "ALK",
            "description": "Receptor tyrosine kinase frequently involved in chromosomal rearrangements (e.g., EML4-ALK fusion) in oncogenesis.",
            "associated_disease": "Non-Small Cell Lung Cancer, Anaplastic Large Cell Lymphoma",
            "clinical_significance": "Drives exceptional response rates to ALK tyrosine kinase inhibitors (Alectinib, Brigatinib, Lorlatinib).",
            "evidence_level": "Level 1A",
            "clinical_relevance": 24.5,
            "evidence_quality": 19.0,
            "validation_strength": 19.0,
            "diagnostic_utility": 14.5,
            "therapeutic_association": 18.0,
            "score": 95.0,
            "methodology_note": "Score reflects high-level prospective randomized Phase III trial evidence.",
            "source": "OncoKB / NCCN"
        },
        {
            "name": "Tumor Protein P53",
            "gene_symbol": "TP53",
            "description": "The guardian of the genome; master transcriptional regulator of DNA repair, senescence, and apoptosis; mutated in over 50% of human malignancies.",
            "associated_disease": "Pan-cancer spectrum, Li-Fraumeni Syndrome, Ovarian High-Grade Serous Carcinoma",
            "clinical_significance": "Prognostic biomarker associated with genomic instability, chemotherapy resistance, and investigational p53 reactivation agents.",
            "evidence_level": "Level 1B",
            "clinical_relevance": 23.0,
            "evidence_quality": 18.0,
            "validation_strength": 18.0,
            "diagnostic_utility": 14.0,
            "therapeutic_association": 18.0,
            "score": 91.0,
            "methodology_note": "Score reflects ubiquitous somatic prevalence and prognostic relevance across cancer lineages.",
            "source": "ClinVar / IARC TP53 Database"
        }
    ]

    for b in biomarkers_data:
        if not db.query(Biomarker).filter(Biomarker.gene_symbol == b["gene_symbol"]).first():
            db.add(Biomarker(**b))
    db.commit()

    # 5. Seed Regulatory Records
    regulatory_data = [
        {
            "drug_name": "Pembrolizumab",
            "agency": "FDA",
            "event_type": "Approval",
            "event_date": "2014-09-04",
            "status": "Approved",
            "description": "First-in-class Accelerated Approval for patients with unresectable or metastatic melanoma progressing after ipilimumab.",
            "source_url": "https://www.fda.gov/drugs"
        },
        {
            "drug_name": "Pembrolizumab",
            "agency": "FDA",
            "event_type": "Label Update",
            "event_date": "2020-04-28",
            "status": "Approved",
            "description": "Approval of new 400 mg every 6-week dosing schedule across all approved adult indications.",
            "source_url": "https://www.fda.gov/drugs"
        },
        {
            "drug_name": "Sotorasib",
            "agency": "FDA",
            "event_type": "Approval",
            "event_date": "2021-05-28",
            "status": "Approved",
            "description": "Accelerated Approval as first targeted therapy for adult patients with KRAS G12C-mutated locally advanced or metastatic NSCLC.",
            "source_url": "https://www.fda.gov/news-events"
        },
        {
            "drug_name": "Sotorasib",
            "agency": "EMA",
            "event_type": "Approval",
            "event_date": "2022-01-06",
            "status": "Approved",
            "description": "Conditional Marketing Authorisation granted by the European Medicines Agency for pretreated KRAS G12C mutant advanced NSCLC.",
            "source_url": "https://www.ema.europa.eu"
        },
        {
            "drug_name": "Adagrasib",
            "agency": "FDA",
            "event_type": "Approval",
            "event_date": "2022-12-12",
            "status": "Approved",
            "description": "Accelerated Approval granted for adult patients with KRAS G12C-mutated locally advanced or metastatic NSCLC.",
            "source_url": "https://www.fda.gov/news-events"
        },
        {
            "drug_name": "Osimertinib",
            "agency": "FDA",
            "event_type": "Approval",
            "event_date": "2018-04-18",
            "status": "Approved",
            "description": "Approval for first-line treatment of patients with metastatic NSCLC whose tumors have EGFR exon 19 deletions or exon 21 L858R mutations.",
            "source_url": "https://www.fda.gov/drugs"
        },
        {
            "drug_name": "Metformin",
            "agency": "FDA",
            "event_type": "Safety Alert",
            "event_date": "2020-05-28",
            "status": "Safety Communication",
            "description": "FDA alerted patients and healthcare professionals to voluntarily recall certain extended-release (ER) metformin lots due to NDMA levels.",
            "source_url": "https://www.fda.gov/safety"
        },
        {
            "drug_name": "Aspirin",
            "agency": "FDA",
            "event_type": "Label Update",
            "event_date": "2022-04-26",
            "status": "Guideline Update",
            "description": "Guidance aligned with USPSTF recommendation updating benefit-risk calculation of low-dose aspirin in primary cardiovascular prevention.",
            "source_url": "https://www.fda.gov"
        }
    ]

    for r in regulatory_data:
        # Match drug_id if exists
        matched_drug = db.query(Drug).filter(Drug.name == r["drug_name"]).first()
        r["drug_id"] = matched_drug.id if matched_drug else None
        if not db.query(RegulatoryRecord).filter(
            RegulatoryRecord.drug_name == r["drug_name"],
            RegulatoryRecord.event_date == r["event_date"],
            RegulatoryRecord.agency == r["agency"]
        ).first():
            db.add(RegulatoryRecord(**r))
    db.commit()

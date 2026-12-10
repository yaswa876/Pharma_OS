from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database.connection import get_db
from app.models.drug import Drug
from app.schemas.molecule import MoleculeAnalyzeRequest, MoleculeProperties, MoleculeStructureResponse
from app.services.molecule_service import molecule_service

router = APIRouter(prefix="/molecule", tags=["Molecule Analyzer"])

@router.post("/analyze", response_model=MoleculeProperties)
def analyze_molecule(req: MoleculeAnalyzeRequest, db: Session = Depends(get_db)):
    smiles = req.smiles
    name = req.compound_name

    if not smiles and name:
        drug = db.query(Drug).filter(Drug.name.ilike(name.strip())).first()
        if drug and drug.smiles:
            smiles = drug.smiles
        elif not smiles:
            smiles = "CC(=O)OC1=CC=CC=C1C(=O)O"  # fallback default to Aspirin

    if not smiles:
        smiles = "CC(=O)OC1=CC=CC=C1C(=O)O"

    return molecule_service.analyze_smiles(smiles, name=name)

@router.post("/structure", response_model=MoleculeStructureResponse)
def get_molecule_structure(req: MoleculeAnalyzeRequest, db: Session = Depends(get_db)):
    smiles = req.smiles
    name = req.compound_name

    if not smiles and name:
        drug = db.query(Drug).filter(Drug.name.ilike(name.strip())).first()
        if drug and drug.smiles:
            smiles = drug.smiles

    if not smiles:
        smiles = "CC(=O)OC1=CC=CC=C1C(=O)O"

    props = molecule_service.analyze_smiles(smiles, name=name)
    svg = molecule_service.generate_2d_svg(smiles, compound_name=name or props.compound_name or "Molecule")

    return MoleculeStructureResponse(
        smiles=smiles,
        svg_2d=svg,
        compound_name=name or props.compound_name,
        properties=props
    )

@router.get("/{drug_id}", response_model=MoleculeStructureResponse)
def get_drug_molecule(drug_id: int, db: Session = Depends(get_db)):
    drug = db.query(Drug).filter(Drug.id == drug_id).first()
    if not drug:
        raise HTTPException(status_code=404, detail="Drug not found")

    smiles = drug.smiles or "CC(=O)OC1=CC=CC=C1C(=O)O"
    props = molecule_service.analyze_smiles(smiles, name=drug.name)
    svg = molecule_service.generate_2d_svg(smiles, compound_name=drug.name)

    return MoleculeStructureResponse(
        smiles=smiles,
        svg_2d=svg,
        compound_name=drug.name,
        properties=props
    )

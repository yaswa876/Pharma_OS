import os
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from app.database.connection import get_db
from app.models.report import Report
from app.models.user import User
from app.schemas.report import ReportGenerateRequest, ReportResponse, ReportListResponse
from app.services.report_service import report_service
from app.core.security import get_current_user, get_optional_user

router = APIRouter(prefix="/reports", tags=["Report Generation"])

@router.post("/generate", response_model=ReportResponse, status_code=status.HTTP_201_CREATED)
def generate_report(
    req: ReportGenerateRequest,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db)
):
    user_id = current_user.id if current_user else 1
    target = req.target_name or req.target_id or "Pharmaceutical Intelligence"

    db_report = report_service.generate_report(
        db=db,
        user_id=user_id,
        report_type=req.report_type,
        target_name=target,
        file_format=req.format,
        include_trials=req.include_trials,
        include_regulatory=req.include_regulatory
    )

    return ReportResponse(
        id=db_report.id,
        user_id=db_report.user_id,
        report_type=db_report.report_type,
        title=db_report.title,
        file_path=db_report.file_path,
        file_format=db_report.file_format,
        file_size=db_report.file_size,
        download_url=f"/api/reports/{db_report.id}/download",
        created_at=db_report.created_at
    )

@router.get("", response_model=ReportListResponse)
def list_reports(
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db)
):
    user_id = current_user.id if current_user else 1
    reports = db.query(Report).filter(Report.user_id == user_id).order_by(Report.created_at.desc()).all()

    items = [
        ReportResponse(
            id=r.id,
            user_id=r.user_id,
            report_type=r.report_type,
            title=r.title,
            file_path=r.file_path,
            file_format=r.file_format,
            file_size=r.file_size,
            download_url=f"/api/reports/{r.id}/download",
            created_at=r.created_at
        )
        for r in reports
    ]
    return ReportListResponse(total=len(items), items=items)

@router.get("/{report_id}", response_model=ReportResponse)
def get_report(report_id: int, db: Session = Depends(get_db)):
    r = db.query(Report).filter(Report.id == report_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Report not found")

    return ReportResponse(
        id=r.id,
        user_id=r.user_id,
        report_type=r.report_type,
        title=r.title,
        file_path=r.file_path,
        file_format=r.file_format,
        file_size=r.file_size,
        download_url=f"/api/reports/{r.id}/download",
        created_at=r.created_at
    )

@router.get("/{report_id}/download")
def download_report(report_id: int, db: Session = Depends(get_db)):
    r = db.query(Report).filter(Report.id == report_id).first()
    if not r or not r.file_path or not os.path.exists(r.file_path):
        raise HTTPException(status_code=404, detail="Report file not found on disk")

    media_type = "application/pdf"
    if r.file_format == "CSV":
        media_type = "text/csv"
    elif r.file_format in ["EXCEL", "XLSX"]:
        media_type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

    return FileResponse(
        path=r.file_path,
        media_type=media_type,
        filename=os.path.basename(r.file_path)
    )

@router.delete("/{report_id}")
def delete_report(
    report_id: int,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db)
):
    r = db.query(Report).filter(Report.id == report_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Report not found")
    if r.file_path and os.path.exists(r.file_path):
        try:
            os.remove(r.file_path)
        except Exception:
            pass
    db.delete(r)
    db.commit()
    return {"status": "success", "message": "Report deleted successfully"}

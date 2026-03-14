from pydantic import BaseModel
import uuid


class GoogleSignInRequest(BaseModel):
    token: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserResponse(BaseModel):
    id: uuid.UUID
    userName: str
    email: str | None
    authProvider: str

    class Config:
        from_attributes = True


class UpdateUsernameRequest(BaseModel):
    userName: str

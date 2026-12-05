import { UserInfoModel } from "./user-info-model"

// Password never travels here.
export interface UserModel {
  id: string
  email: string
  firstName: string
  lastName: string
  // Platform role; null for residents/owners (access via memberships).
  roleId: string | null
  active: boolean
  emailVerified: boolean
  createdAt: string
  updatedAt: string
  roleName?: string
}

export interface UserRegisterRequest {
  email: string
  password: string
  firstName: string
  lastName: string
}

export interface UserCreateRequest {
  email: string
  firstName: string
  lastName: string
  roleId?: string | null
}

export interface UserUpdateProfileRequest {
  firstName?: string
  lastName?: string
  password?: string
}

export interface UserUpdateRequest {
  id: string
  firstName?: string
  lastName?: string
  active?: boolean
  // null removes the platform role.
  roleId?: string | null
}

export type VerifyPurpose = "REGISTRO" | "RECUPERACION" | "ALTA_ADMIN"

export interface UserVerifyRequest {
  email: string
  code: string
  purpose: VerifyPurpose
  password?: string
}

export interface UserVerifyResult {
  message: string
  userInfo?: UserInfoModel
}

export interface UserResendOtpRequest {
  email: string
  purpose: VerifyPurpose
}

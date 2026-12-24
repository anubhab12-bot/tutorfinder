import {
  BatchSize,
  ChildGender,
  TeachingArrangement,
  UserRole,
} from '@tutorfinder/contracts';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class ChildRequirementDto {
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name!: string;

  @IsOptional()
  @IsNumber()
  @Min(3)
  @Max(22)
  age?: number;

  @IsString()
  @MinLength(2)
  @MaxLength(160)
  schoolName!: string;

  @IsEnum(ChildGender)
  gender!: ChildGender;

  @IsBoolean()
  okWithCoEdBatch!: boolean;

  @IsString()
  classLevel!: string;

  @IsString()
  board!: string;

  @IsArray()
  @IsString({ each: true })
  subjects!: string[];

  @IsEnum(BatchSize)
  preferredBatchSize!: BatchSize;

  @IsEnum(TeachingArrangement)
  preferredArrangement!: TeachingArrangement;
}

export class RegisterDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  fullName!: string;

  @IsEmail()
  @Matches(/^[a-zA-Z0-9._%+-]+@gmail\.com$/i, {
    message: 'Email must be a valid @gmail.com address.',
  })
  email!: string;

  @IsOptional()
  @IsString()
  @Matches(/^\+91\d{10}$/, {
    message: 'Mobile number must be 10 digits with +91 prefix.',
  })
  phone?: string;

  @IsString()
  @MinLength(8)
  @MaxLength(128)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/, {
    message:
      'Password must be at least 8 characters and include uppercase, lowercase, and a number.',
  })
  password!: string;

  @IsEnum([UserRole.PARENT, UserRole.TUTOR])
  role!: UserRole.PARENT | UserRole.TUTOR;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  locality?: string;

  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  defaultLat?: number;

  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  defaultLng?: number;

  @IsOptional()
  @IsBoolean()
  locationConsentGranted?: boolean;

  @IsOptional()
  @IsBoolean()
  parentalConsentAccepted?: boolean;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ChildRequirementDto)
  children?: ChildRequirementDto[];
}

export class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(1)
  password!: string;
}

export class GoogleAuthDto {
  @IsString()
  @MinLength(10)
  idToken!: string;

  @IsOptional()
  @IsEnum([UserRole.PARENT, UserRole.TUTOR])
  role?: UserRole.PARENT | UserRole.TUTOR;
}

export class RequestOtpDto {
  @IsString()
  @MinLength(10)
  @MaxLength(16)
  phone!: string;
}

export class VerifyOtpDto {
  @IsString()
  @MinLength(10)
  @MaxLength(16)
  phone!: string;

  @IsString()
  @MinLength(6)
  @MaxLength(6)
  otp!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  fullName?: string;

  @IsOptional()
  @IsEnum([UserRole.PARENT, UserRole.TUTOR])
  role?: UserRole.PARENT | UserRole.TUTOR;
}

export class RefreshTokenDto {
  @IsString()
  @MinLength(10)
  refreshToken!: string;
}

export class FirebasePhoneAuthDto {
  @IsString()
  @MinLength(20)
  idToken!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  fullName?: string;

  @IsOptional()
  @IsEnum([UserRole.PARENT, UserRole.TUTOR])
  role?: UserRole.PARENT | UserRole.TUTOR;
}

export class ForgotPasswordDto {
  @IsEmail()
  email!: string;

  @IsString()
  @Matches(/^\+91\d{10}$/, {
    message: 'Registered mobile number must be +91 followed by 10 digits.',
  })
  phone!: string;
}

export class ResetPasswordDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(6)
  @MaxLength(6)
  recoveryCode!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(128)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/, {
    message:
      'Password must be at least 8 characters and include uppercase, lowercase, and a number.',
  })
  newPassword!: string;
}

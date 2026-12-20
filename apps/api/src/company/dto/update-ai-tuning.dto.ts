import { Type } from "class-transformer";
import { IsNumber, IsOptional, Max, Min, ValidateNested } from "class-validator";

class MarginsDto {
  @IsOptional() @IsNumber() @Min(0) @Max(5) economy?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(5) balanced?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(5) premium?: number;
}

class CostsDto {
  @IsOptional() @IsNumber() @Min(0) panelPerKw?: number;
  @IsOptional() @IsNumber() @Min(0) inverterPerKw?: number;
  @IsOptional() @IsNumber() @Min(0) batteryPerKwh?: number;
  @IsOptional() @IsNumber() @Min(0) baseInstall?: number;
}

export class UpdateAiTuningDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => MarginsDto)
  margins?: MarginsDto;

  @IsOptional() @IsNumber() @Min(0.1) @Max(1) efficiencyThreshold?: number;
  @IsOptional() @IsNumber() @Min(0.1) @Max(3) irradianceAdj?: number;

  @IsOptional()
  @ValidateNested()
  @Type(() => CostsDto)
  costs?: CostsDto;

  @IsOptional() @IsNumber() @Min(50) @Max(2000) panelWatt?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(10) tariffUsdPerKwh?: number;
}

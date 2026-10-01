/**
 * Options for PartialType in the update DTOs. By default PartialType marks
 * every field @IsOptional(), which skips validation for null as well as for
 * a missing field — `{ "name": null }` then reached the database and came back
 * as a 500. With this, only a missing field is skipped: null goes through the
 * field's own validators and is refused unless the create DTO already allows
 * it (the nullable fields carry their own @IsOptional()).
 */
export const NULL_IS_A_VALUE = { skipNullProperties: false } as const;

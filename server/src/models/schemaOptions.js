// Shared options for every schema: timestamps, virtuals in JSON, no __v, no duplicate `id`.
// Usage: new Schema({ ... }, schemaOptions())   or   schemaOptions({ hide: ['secretField'] })

export function schemaOptions({ hide = [] } = {}) {
  const transform = (_doc, ret) => {
    delete ret.id;
    delete ret.__v;
    for (const field of hide) delete ret[field];
    return ret;
  };
  return {
    timestamps: true,
    toJSON: { virtuals: true, versionKey: false, transform },
    toObject: { virtuals: true, versionKey: false, transform },
  };
}

// Sub-documents that should not get their own _id
export const noId = { _id: false };

import mongoose from 'mongoose'

const organizationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  },
  { timestamps: true },
)

export interface OrganizationDocument extends mongoose.Document {
  name: string
  slug: string
}

export const Organization =
  mongoose.models.Organization ||
  mongoose.model<OrganizationDocument>('Organization', organizationSchema)

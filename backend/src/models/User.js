import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
            maxlength: 80,
        },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
            maxlength: 254,
        },
        passwordHash: {
            type: String,
            select: false,
            default: null,
        },
        googleId: {
            type: String,
            unique: true,
            sparse: true,
            index: true,
        },
        avatarUrl: {
            type: String,
            default: null,
        },
        authProvider: {
            type: String,
            enum: ["local", "google"],
            default: "local",
        },
        role: {
            type: String,
            enum: ["user", "admin"],
            default: "user",
        },
        plan: {
            type: String,
            enum: ["free", "premium"],
            default: "free",
        },
    },
    { timestamps: true }
);

export const User = mongoose.model("User", userSchema);
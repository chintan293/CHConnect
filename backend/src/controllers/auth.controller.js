import User from "../models/user.model.js";
import { hasImageKitConfig, uploadChatMedia } from "../lib/imagekit.js";

export async function checkAuth(req, res, next) {
    if (!req.user) {
        return res.status(401).json({message: "Unauthorized"});

    }

    res.status(200).json(req.user);
}

export async function updateProfile(req, res) {
    try {
        const userId = req.user._id;
        const { bio, fullName } = req.body;
        const updateFields = {};

        if (typeof bio === "string") {
            updateFields.bio = bio.trim().slice(0, 140);
        }

        if (typeof fullName === "string" && fullName.trim()) {
            updateFields.fullName = fullName.trim();
        }

        if (req.file) {
            if (!hasImageKitConfig()) {
                return res.status(400).json({ message: "Image upload is not configured" });
            }
            const imageUrl = await uploadChatMedia(req.file);
            updateFields.profilePic = imageUrl;
        }

        const updatedUser = await User.findByIdAndUpdate(
            userId,
            { $set: updateFields },
            { new: true }
        ).select("-clerkId");

        res.status(200).json(updatedUser);
    } catch (error) {
        console.error("Error in updateProfile:", error.message);
        res.status(500).json({ message: "Failed to update profile" });
    }
}

import mongoose from "mongoose";


const userSchema = new mongoose.Schema({

    clerkId: {
        type: String,
        required: true,
        unique: true,
    },
    email: {
        type: String,
        required: true,
        unique: true,
    },
    fullName: {
        type: String,
        required: true,
    },
    profilePic: {
        type: String,
        default: "",
    },
    // Add
    bio: {
        type: String,
        default: "Hey there! I am using CHConnect.",
        maxlength: 140,
    },

    }, 
    {timestamps: true}, //createdAt , updatedAt
);

//is member since 2015

const User = mongoose.model("User",userSchema);

export default User;
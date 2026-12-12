const API_BASE_URL = "http://127.0.0.1:8000/api";

async function getCSRFToken() {
    const response = await fetch(`${API_BASE_URL}/csrf/`, {
        credentials: "include"
    });

    if (!response.ok) {
        throw new Error("Could not retrieve CSRF token.");
    }

    const token = document.cookie
        .split("; ")
        .find(row => row.startsWith("csrftoken="))
        ?.split("=")[1];

    if (!token) {
        throw new Error("CSRF token is missing.");
    }

    return token;
}

document.getElementById("register-form").addEventListener("submit", async (event) => {
    event.preventDefault();

    const username = document.getElementById("username").value.trim();
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;
    const confirmPassword = document.getElementById("confirm-password").value;

    const errorElement = document.getElementById("register-error");
    const successElement = document.getElementById("register-success");
    const button = document.getElementById("register-button");

    errorElement.textContent = "";
    successElement.textContent = "";

    if (password !== confirmPassword) {
        errorElement.textContent = "Passwords do not match.";
        return;
    }

    button.disabled = true;
    button.textContent = "Creating account...";

    try {
        const csrfToken = await getCSRFToken();

        const response = await fetch(`${API_BASE_URL}/register/`, {
            method: "POST",
            credentials: "include",
            headers: {
                "Content-Type": "application/json",
                "X-CSRFToken": csrfToken
            },
            body: JSON.stringify({
                username,
                email,
                password,
                confirm_password: confirmPassword
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.detail || "Registration failed.");
        }

        successElement.textContent = "Account created successfully! You can now log in.";
        document.getElementById("register-form").reset();

    } catch (error) {
        errorElement.textContent = error.message;

    } finally {
        button.disabled = false;
        button.textContent = "Create Account";
    }
});
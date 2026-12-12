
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

document.getElementById("login-form").addEventListener("submit", async (event) => {
    event.preventDefault();

    const username = document.getElementById("username").value.trim();
    const password = document.getElementById("password").value;
    const errorElement = document.getElementById("login-error");
    const button = event.target.querySelector("button");

    errorElement.textContent = "";
    button.disabled = true;
    button.textContent = "Logging in...";

    try {
        const csrfToken = await getCSRFToken();

        const response = await fetch(`${API_BASE_URL}/login/`, {
            method: "POST",
            credentials: "include",
            headers: {
                "Content-Type": "application/json",
                "X-CSRFToken": csrfToken
            },
            body: JSON.stringify({ username, password })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.detail || "Login failed.");
        }

        window.location.href = "index.html";

    } catch (error) {
        errorElement.textContent = error.message;
    } finally {
        button.disabled = false;
        button.textContent = "Login";
    }
});

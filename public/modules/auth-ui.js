import { $, toast } from "./ui.js";
import { request, setAccessToken } from "./client.js";
export let identity = { role: "guest", sub: "", shelterIds: [] };
let config;
function feedback(message, error = false) {
  $("auth-notice").textContent = message;
  $("auth-notice").hidden = false;
  $("auth-notice").classList.toggle("error", error);
  toast(message, error);
}
async function identify() {
  try {
    identity = await request("/api/me");
  } catch {
    identity = { role: "guest", sub: "", shelterIds: [] };
  }
  $("identity-status").textContent =
    identity.role === "guest"
      ? "Public preview"
      : `${identity.role === "coordinator" ? "Coordinator" : identity.role === "shelter" ? "Shelter member" : "Volunteer"} session`;
  dispatchEvent(new CustomEvent("blanket:identity", { detail: identity }));
}
async function cognito(action, body) {
  const response = await fetch(
    `https://cognito-idp.${config.region}.amazonaws.com/`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/x-amz-json-1.1",
        "X-Amz-Target": `AWSCognitoIdentityProviderService.${action}`,
      },
      body: JSON.stringify({ ClientId: config.clientId, ...body }),
    },
  );
  const result = await response.json();
  if (!response.ok)
    throw new Error(result.message || "Sign-in request failed.");
  return result;
}
export async function initAuth() {
  $("open-access").onclick = () => $("access-dialog").showModal();
  $("close-access").onclick = () => $("access-dialog").close();
  $("unlock-access").onclick = async () => {
    $("unlock-access").disabled = true;
    setAccessToken("");
    await identify();
    $("unlock-access").disabled = false;
    if (identity.role !== "coordinator") {
      feedback("Coordinator key was not accepted.", true);
      return;
    }
    $("access-dialog").close();
    toast("Coordinator controls unlocked.");
  };
  $("signout").onclick = () => {
    setAccessToken("");
    $("access-key").value = "";
    $("auth-password").value = "";
    identity = { role: "guest", sub: "", shelterIds: [] };
    $("identity-status").textContent = "Public preview";
    $("access-dialog").close();
    dispatchEvent(new CustomEvent("blanket:identity", { detail: identity }));
    toast("Signed out and coordinator key cleared.");
  };
  $("auth-mode").onchange = () => {
    const mode = $("auth-mode").value;
    $("auth-submit").textContent = {
      signin: "Sign in",
      signup: "Create volunteer account",
      confirm: "Confirm email",
    }[mode];
    $("auth-code-group").hidden = $("auth-mode").value !== "confirm";
    $("auth-password-group").hidden = $("auth-mode").value === "confirm";
    $("auth-password").required = $("auth-mode").value !== "confirm";
  };
  $("auth-mode").onchange();
  $("identity-form").onsubmit = async (event) => {
    event.preventDefault();
    if (!config?.enabled) {
      toast("Individual sign-in is not configured on this environment.", true);
      return;
    }
    $("auth-submit").disabled = true;
    try {
      const Username = $("auth-email").value,
        Password = $("auth-password").value,
        mode = $("auth-mode").value;
      if (mode === "signup") {
        await cognito("SignUp", {
          Username,
          Password,
          UserAttributes: [{ Name: "email", Value: Username }],
        });
        $("auth-mode").value = "confirm";
        $("auth-mode").onchange();
        feedback(
          "Check your email for the confirmation code. New accounts have volunteer access.",
        );
      } else if (mode === "confirm") {
        await cognito("ConfirmSignUp", {
          Username,
          ConfirmationCode: $("auth-code").value,
        });
        $("auth-mode").value = "signin";
        $("auth-mode").onchange();
        feedback("Email confirmed. Sign in to continue.");
      } else {
        const result = await cognito("InitiateAuth", {
          AuthFlow: "USER_PASSWORD_AUTH",
          AuthParameters: { USERNAME: Username, PASSWORD: Password },
        });
        if (!result.AuthenticationResult)
          throw new Error(
            `Account requires ${result.ChallengeName || "an administrator action"}. Complete that step in Cognito before signing in here.`,
          );
        setAccessToken(result.AuthenticationResult.AccessToken);
        $("auth-password").value = "";
        await identify();
        if (identity.role === "guest") {
          setAccessToken("");
          throw new Error(
            "Your session could not be verified. Try signing in again.",
          );
        }
        $("access-dialog").close();
        toast("You’re signed in. Your workspace permissions are ready.");
      }
    } catch (error) {
      feedback(error.message, true);
    } finally {
      $("auth-submit").disabled = false;
    }
  };
  try {
    config = await request("/api/auth/config");
    $("identity-form").hidden = !config.enabled;
    $("auth-explanation").textContent = config.enabled
      ? "Sign in to manage your assignments and records. New accounts have volunteer access. Shelter and coordinator access is assigned by an administrator."
      : "This local preview uses coordinator access. Individual sign-in is available on the live workspace.";
    await identify();
  } catch (error) {
    feedback(error.message, true);
  }
}

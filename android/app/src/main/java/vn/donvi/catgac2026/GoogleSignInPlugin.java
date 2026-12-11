package vn.donvi.catgac2026;

import android.app.Activity;
import androidx.annotation.NonNull;
import androidx.credentials.ClearCredentialStateRequest;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.ClearCredentialException;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.credentials.exceptions.NoCredentialException;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.libraries.identity.googleid.GetGoogleIdOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import java.util.concurrent.Executor;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "GoogleSignIn")
public class GoogleSignInPlugin extends Plugin {
  private final Executor executor = Executors.newSingleThreadExecutor();

  @PluginMethod
  public void signIn(PluginCall call) {
    String webClientId = call.getString("webClientId");
    if (webClientId == null || webClientId.trim().isEmpty()) {
      call.reject("MISSING_WEB_CLIENT_ID");
      return;
    }

    String hashedNonce = call.getString("hashedNonce");
    Activity activity = getActivity();
    if (activity == null) {
      call.reject("NO_ACTIVITY");
      return;
    }

    GetGoogleIdOption.Builder optionBuilder = new GetGoogleIdOption.Builder()
      .setFilterByAuthorizedAccounts(false)
      .setServerClientId(webClientId.trim())
      .setAutoSelectEnabled(false);

    if (hashedNonce != null && !hashedNonce.trim().isEmpty()) {
      optionBuilder.setNonce(hashedNonce.trim());
    }

    GetCredentialRequest request = new GetCredentialRequest.Builder()
      .addCredentialOption(optionBuilder.build())
      .build();

    CredentialManager credentialManager = CredentialManager.create(activity);
    activity.runOnUiThread(() ->
      credentialManager.getCredentialAsync(
        activity,
        request,
        null,
        executor,
        new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
          @Override
          public void onResult(GetCredentialResponse result) {
            Credential credential = result.getCredential();
            if (
              credential instanceof CustomCredential &&
              GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(
                credential.getType()
              )
            ) {
              try {
                GoogleIdTokenCredential googleCred =
                  GoogleIdTokenCredential.createFrom(credential.getData());
                JSObject ret = new JSObject();
                ret.put("idToken", googleCred.getIdToken());
                ret.put("email", googleCred.getId());
                ret.put("displayName", googleCred.getDisplayName());
                call.resolve(ret);
              } catch (Exception e) {
                call.reject("TOKEN_PARSE_ERROR", e.getMessage(), e);
              }
            } else {
              call.reject("UNSUPPORTED_CREDENTIAL");
            }
          }

          @Override
          public void onError(@NonNull GetCredentialException e) {
            if (e instanceof GetCredentialCancellationException) {
              call.reject("CANCELLED", e.getMessage(), e);
            } else if (e instanceof NoCredentialException) {
              call.reject("NO_CREDENTIAL", e.getMessage(), e);
            } else {
              call.reject("CREDENTIAL_ERROR", e.getMessage(), e);
            }
          }
        }
      )
    );
  }

  @PluginMethod
  public void signOut(PluginCall call) {
    Activity activity = getActivity();
    if (activity == null) {
      call.resolve();
      return;
    }

    CredentialManager credentialManager = CredentialManager.create(activity);
    credentialManager.clearCredentialStateAsync(
      new ClearCredentialStateRequest(),
      null,
      executor,
      new CredentialManagerCallback<Void, ClearCredentialException>() {
        @Override
        public void onResult(Void unused) {
          call.resolve();
        }

        @Override
        public void onError(@NonNull ClearCredentialException e) {
          call.resolve();
        }
      }
    );
  }
}

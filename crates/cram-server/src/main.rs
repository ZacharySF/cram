//! `cram`: the CRAM study app server. Storage, HTTP API, SSE, omp agents, embedded UI.

mod agent;
mod api;
mod app;
mod bundle;
mod db;
mod error;
mod ops;
mod share;
mod share_client;

use std::net::{IpAddr, SocketAddr};
use std::path::PathBuf;
use std::sync::Arc;

use anyhow::Context;
use clap::{Parser, Subcommand};
use tokio::sync::broadcast;
use tokio_util::sync::CancellationToken;

use crate::agent::Agents;
use crate::app::App;
use crate::db::Db;
use crate::share::Imports;
use crate::share_client::ShareClient;

#[derive(Parser)]
#[command(name = "cram", version, about = "CRAM: study maps, spaced repetition and agent tutors")]
struct Cli {
    #[command(subcommand)]
    command: Option<Command>,
    /// Port to listen on.
    #[arg(long, global = true, default_value_t = 7357)]
    port: u16,
    /// Address to bind.
    #[arg(long, global = true, default_value = "127.0.0.1")]
    listen: IpAddr,
    /// Data directory (default: $CRAM_DATA, else $XDG_DATA_HOME/cram, else ~/.local/share/cram).
    #[arg(long, global = true)]
    data: Option<PathBuf>,
    /// Open the app in the browser once it is listening.
    #[arg(long, global = true)]
    open: bool,
}

#[derive(Subcommand)]
enum Command {
    /// Run the server (the default).
    Serve,
}

fn data_dir(flag: Option<PathBuf>) -> anyhow::Result<PathBuf> {
    if let Some(d) = flag {
        return Ok(d);
    }
    if let Some(d) = std::env::var_os("CRAM_DATA").filter(|v| !v.is_empty()) {
        return Ok(PathBuf::from(d));
    }
    if let Some(d) = std::env::var_os("XDG_DATA_HOME").filter(|v| !v.is_empty()) {
        return Ok(PathBuf::from(d).join("cram"));
    }
    let home = std::env::var_os("HOME").context("HOME is not set; pass --data")?;
    Ok(PathBuf::from(home).join(".local/share/cram"))
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env().unwrap_or_else(|_| "cram=info,warn".into()),
        )
        .init();
    let cli = Cli::parse();
    // `serve` is the only command and the default.
    match cli.command {
        Some(Command::Serve) | None => {}
    }

    let data = data_dir(cli.data)?;
    std::fs::create_dir_all(data.join("courses")).with_context(|| format!("creating {}", data.display()))?;
    let data = std::fs::canonicalize(&data)?;
    // Import previews never outlive the process.
    let _ = std::fs::remove_dir_all(data.join("imports"));
    let db = Db::open(&data.join("cram.db")).context("opening the database")?;
    db.call(|c| {
        db::reset_chat_statuses(c)?;
        db::fail_orphaned_quizzes(c)
    })
    .await
    .map_err(|e| anyhow::anyhow!(e.message))?;

    let (events, _) = broadcast::channel(1024);
    let app = Arc::new(App {
        db,
        events,
        data,
        agents: Agents::default(),
        shutdown: CancellationToken::new(),
        share: ShareClient::from_env(),
        imports: Imports::default(),
    });

    // Detect omp in the background; `/api/agent` waits for the answer.
    {
        let app = Arc::clone(&app);
        tokio::spawn(async move {
            let info = app.agents.info(&app).await;
            if info.available {
                tracing::info!("omp {} ready with {} models", info.version, info.models.len());
            } else {
                tracing::warn!("agents unavailable: {}", info.error);
            }
        });
    }

    let addr = SocketAddr::new(cli.listen, cli.port);
    let listener = tokio::net::TcpListener::bind(addr).await.with_context(|| format!("binding {addr}"))?;
    let url = format!("http://{addr}/");
    tracing::info!("CRAM on {url} (data: {})", app.data.display());
    if cli.open
        && let Err(e) = std::process::Command::new("xdg-open").arg(&url).spawn()
    {
        tracing::warn!("xdg-open: {e}");
    }

    let shutdown = app.shutdown.clone();
    tokio::spawn(async move {
        let _ = tokio::signal::ctrl_c().await;
        tracing::info!("shutting down");
        shutdown.cancel();
    });
    axum::serve(listener, api::router(Arc::clone(&app)))
        .with_graceful_shutdown(app.shutdown.clone().cancelled_owned())
        .await?;
    app.agents.shutdown().await;
    Ok(())
}
